package br.com.euowender.empresa360.servico;

import br.com.euowender.empresa360.dominio.*;
import br.com.euowender.empresa360.dto.PedidoDtos.*;
import br.com.euowender.empresa360.excecao.ConflitoException;
import br.com.euowender.empresa360.excecao.NaoEncontradoException;
import br.com.euowender.empresa360.excecao.RegraNegocioException;
import br.com.euowender.empresa360.repositorio.PedidoRepository;
import br.com.euowender.empresa360.seguranca.UsuarioAutenticado;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

@Service
public class PedidoService {

    /** Teto de desconto por papel: VENDEDOR 10%, ADMIN 30%. */
    public static BigDecimal tetoDesconto(Papel papel) {
        return switch (papel) {
            case ADMIN -> new BigDecimal("30");
            case VENDEDOR -> new BigDecimal("10");
            default -> BigDecimal.ZERO;
        };
    }

    private final PedidoRepository pedidos;
    private final ClienteService clientes;
    private final ProdutoService produtos;
    private final EstoqueService estoque;
    private final FinanceiroService financeiro;
    private final AuditoriaService auditoria;
    private final Clock relogio;

    public PedidoService(PedidoRepository pedidos, ClienteService clientes, ProdutoService produtos,
                         EstoqueService estoque, FinanceiroService financeiro,
                         AuditoriaService auditoria, Clock relogio) {
        this.pedidos = pedidos;
        this.clientes = clientes;
        this.produtos = produtos;
        this.estoque = estoque;
        this.financeiro = financeiro;
        this.auditoria = auditoria;
        this.relogio = relogio;
    }

    @Transactional(readOnly = true)
    public Page<PedidoResponse> listar(StatusPedido status, Long clienteId, Pageable pageable) {
        return pedidos.buscar(status, clienteId, pageable).map(PedidoService::paraResponse);
    }

    @Transactional(readOnly = true)
    public PedidoResponse buscarPorId(Long id) {
        return paraResponse(buscar(id));
    }

    @Transactional
    public PedidoResponse criar(PedidoRequest req, UsuarioAutenticado autor) {
        Cliente cliente = clientes.buscar(req.clienteId());
        if (!cliente.isAtivo()) {
            throw new RegraNegocioException("Cliente inativo não pode receber pedidos.");
        }
        BigDecimal desconto = req.descontoPercentual() == null ? BigDecimal.ZERO : req.descontoPercentual();
        BigDecimal teto = tetoDesconto(autor.papel());
        if (desconto.compareTo(teto) > 0) {
            throw new RegraNegocioException("Desconto de " + desconto + "% acima do teto de " + teto
                    + "% permitido para o papel " + autor.papel() + ".");
        }
        // Agrupa itens repetidos do mesmo produto
        Map<Long, Integer> quantidades = new HashMap<>();
        for (ItemPedidoRequest item : req.itens()) {
            quantidades.merge(item.produtoId(), item.quantidade(), Integer::sum);
        }
        Pedido pedido = new Pedido(cliente, desconto.setScale(2, RoundingMode.HALF_UP), req.observacao(),
                autor.email(), LocalDateTime.now(relogio));
        BigDecimal subtotal = BigDecimal.ZERO;
        for (Map.Entry<Long, Integer> e : quantidades.entrySet()) {
            Produto produto = produtos.buscar(e.getKey());
            if (!produto.isAtivo()) {
                throw new RegraNegocioException("Produto " + produto.getSku() + " está inativo.");
            }
            ItemPedido item = new ItemPedido(produto, e.getValue(), produto.getPrecoVenda());
            pedido.adicionarItem(item);
            subtotal = subtotal.add(item.getSubtotal());
        }
        BigDecimal descontoValor = subtotal.multiply(desconto).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
        pedido.setSubtotal(subtotal.setScale(2, RoundingMode.HALF_UP));
        pedido.setDescontoValor(descontoValor);
        pedido.setTotal(subtotal.subtract(descontoValor).setScale(2, RoundingMode.HALF_UP));
        pedido.registrarHistorico(null, StatusPedido.RASCUNHO, LocalDateTime.now(relogio), autor.email());
        Pedido salvo = pedidos.saveAndFlush(pedido);
        salvo.setNumero(String.format("PV-%04d", salvo.getId()));
        auditoria.registrar("Pedido", salvo.getId(), "CRIACAO",
                "Pedido " + salvo.getNumero() + " criado para " + cliente.getNome(), autor.email());
        return paraResponse(salvo);
    }

    /** Confirma o pedido e baixa o estoque de todos os itens (transacional). */
    @Transactional
    public PedidoResponse confirmar(Long id, UsuarioAutenticado autor) {
        Pedido pedido = buscar(id);
        exigirTransicao(pedido, StatusPedido.CONFIRMADO);
        for (ItemPedido item : pedido.getItens()) {
            estoque.saida(item.getProduto(), item.getQuantidade(),
                    "Venda do pedido " + pedido.getNumero(), "PEDIDO", autor.email());
        }
        transicionar(pedido, StatusPedido.CONFIRMADO, autor.email());
        return paraResponse(pedido);
    }

    /** Fatura o pedido confirmado e gera as contas a receber parceladas. */
    @Transactional
    public PedidoResponse faturar(Long id, FaturarRequest req, UsuarioAutenticado autor) {
        Pedido pedido = buscar(id);
        exigirTransicao(pedido, StatusPedido.FATURADO);
        financeiro.gerarReceberDePedido(pedido, req.parcelas(), req.primeiroVencimento());
        transicionar(pedido, StatusPedido.FATURADO, autor.email());
        return paraResponse(pedido);
    }

    @Transactional
    public PedidoResponse entregar(Long id, UsuarioAutenticado autor) {
        Pedido pedido = buscar(id);
        exigirTransicao(pedido, StatusPedido.ENTREGUE);
        transicionar(pedido, StatusPedido.ENTREGUE, autor.email());
        return paraResponse(pedido);
    }

    /**
     * Cancela o pedido: estorna o estoque se já confirmado/faturado e cancela
     * as contas a receber em aberto. Com parcela já paga, o cancelamento é recusado (409).
     */
    @Transactional
    public PedidoResponse cancelar(Long id, UsuarioAutenticado autor) {
        Pedido pedido = buscar(id);
        exigirTransicao(pedido, StatusPedido.CANCELADO);
        if (pedido.getStatus() == StatusPedido.FATURADO
                && financeiro.existePagaDaOrigem(OrigemConta.PEDIDO, pedido.getId())) {
            throw new ConflitoException("Pedido com parcela já paga não pode ser cancelado.");
        }
        if (pedido.getStatus() == StatusPedido.CONFIRMADO || pedido.getStatus() == StatusPedido.FATURADO) {
            for (ItemPedido item : pedido.getItens()) {
                estoque.estornarSaida(item.getProduto(), item.getQuantidade(),
                        "Estorno do cancelamento do pedido " + pedido.getNumero(), "PEDIDO", autor.email());
            }
            financeiro.cancelarAbertasDaOrigem(OrigemConta.PEDIDO, pedido.getId());
        }
        transicionar(pedido, StatusPedido.CANCELADO, autor.email());
        return paraResponse(pedido);
    }

    private void exigirTransicao(Pedido pedido, StatusPedido destino) {
        if (!pedido.getStatus().podeIrPara(destino)) {
            throw new ConflitoException("Transição inválida: pedido " + pedido.getNumero()
                    + " está " + pedido.getStatus() + " e não pode ir para " + destino + ".");
        }
    }

    private void transicionar(Pedido pedido, StatusPedido destino, String autor) {
        StatusPedido anterior = pedido.getStatus();
        pedido.setStatus(destino);
        pedido.registrarHistorico(anterior, destino, LocalDateTime.now(relogio), autor);
        auditoria.registrar("Pedido", pedido.getId(), "TRANSICAO",
                "Pedido " + pedido.getNumero() + ": " + anterior + " -> " + destino, autor);
    }

    public Pedido buscar(Long id) {
        return pedidos.findById(id)
                .orElseThrow(() -> new NaoEncontradoException("Pedido " + id + " não encontrado."));
    }

    public static PedidoResponse paraResponse(Pedido p) {
        return new PedidoResponse(p.getId(), p.getNumero(),
                new ClienteResumo(p.getCliente().getId(), p.getCliente().getNome()),
                p.getStatus(),
                p.getItens().stream().map(i -> new ItemPedidoResponse(i.getProduto().getId(), i.getProdutoNome(),
                        i.getQuantidade(), i.getPrecoUnitario(), i.getSubtotal())).toList(),
                p.getSubtotal(), p.getDescontoPercentual(), p.getDescontoValor(), p.getTotal(),
                p.getObservacao(), p.getCriadoEm(),
                p.getHistorico().stream().map(h -> new HistoricoResponse(h.getStatusAnterior(), h.getStatusNovo(),
                        h.getOcorridoEm(), h.getUsuario())).toList());
    }
}
