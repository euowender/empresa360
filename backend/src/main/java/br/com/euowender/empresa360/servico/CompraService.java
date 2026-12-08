package br.com.euowender.empresa360.servico;

import br.com.euowender.empresa360.dominio.*;
import br.com.euowender.empresa360.dto.CompraDtos.*;
import br.com.euowender.empresa360.excecao.ConflitoException;
import br.com.euowender.empresa360.excecao.NaoEncontradoException;
import br.com.euowender.empresa360.excecao.RegraNegocioException;
import br.com.euowender.empresa360.repositorio.CompraRepository;
import br.com.euowender.empresa360.seguranca.UsuarioAutenticado;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDateTime;

@Service
public class CompraService {

    private final CompraRepository compras;
    private final FornecedorService fornecedores;
    private final ProdutoService produtos;
    private final EstoqueService estoque;
    private final FinanceiroService financeiro;
    private final AuditoriaService auditoria;
    private final Clock relogio;

    public CompraService(CompraRepository compras, FornecedorService fornecedores, ProdutoService produtos,
                         EstoqueService estoque, FinanceiroService financeiro,
                         AuditoriaService auditoria, Clock relogio) {
        this.compras = compras;
        this.fornecedores = fornecedores;
        this.produtos = produtos;
        this.estoque = estoque;
        this.financeiro = financeiro;
        this.auditoria = auditoria;
        this.relogio = relogio;
    }

    @Transactional(readOnly = true)
    public Page<CompraResponse> listar(StatusCompra status, Long fornecedorId, Pageable pageable) {
        return compras.buscar(status, fornecedorId, pageable).map(CompraService::paraResponse);
    }

    @Transactional(readOnly = true)
    public CompraResponse buscarPorId(Long id) {
        return paraResponse(buscar(id));
    }

    @Transactional
    public CompraResponse criar(CompraRequest req, UsuarioAutenticado autor) {
        Fornecedor fornecedor = fornecedores.buscar(req.fornecedorId());
        if (!fornecedor.isAtivo()) {
            throw new RegraNegocioException("Fornecedor inativo não pode receber pedidos de compra.");
        }
        Compra compra = new Compra(fornecedor, req.observacao(), autor.email(), LocalDateTime.now(relogio));
        BigDecimal total = BigDecimal.ZERO;
        for (ItemCompraRequest itemReq : req.itens()) {
            Produto produto = produtos.buscar(itemReq.produtoId());
            if (!produto.isAtivo()) {
                throw new RegraNegocioException("Produto " + produto.getSku() + " está inativo.");
            }
            ItemCompra item = new ItemCompra(produto, itemReq.quantidade(), itemReq.custoUnitario());
            compra.adicionarItem(item);
            total = total.add(item.getSubtotal());
        }
        compra.setTotal(total.setScale(2, RoundingMode.HALF_UP));
        Compra salva = compras.saveAndFlush(compra);
        salva.setNumero(String.format("PC-%04d", salva.getId()));
        auditoria.registrar("Compra", salva.getId(), "CRIACAO",
                "Compra " + salva.getNumero() + " criada para " + fornecedor.getNome(), autor.email());
        return paraResponse(salva);
    }

    @Transactional
    public CompraResponse enviar(Long id, UsuarioAutenticado autor) {
        Compra compra = buscar(id);
        exigirTransicao(compra, StatusCompra.ENVIADA);
        compra.setStatus(StatusCompra.ENVIADA);
        auditoria.registrar("Compra", id, "TRANSICAO", "Compra " + compra.getNumero() + " enviada ao fornecedor", autor.email());
        return paraResponse(compra);
    }

    /** Recebe a compra: entra no estoque com custo médio e gera as contas a pagar. */
    @Transactional
    public CompraResponse receber(Long id, ReceberCompraRequest req, UsuarioAutenticado autor) {
        Compra compra = buscar(id);
        exigirTransicao(compra, StatusCompra.RECEBIDA);
        for (ItemCompra item : compra.getItens()) {
            estoque.entrada(item.getProduto(), item.getQuantidade(), item.getCustoUnitario(),
                    "Recebimento da compra " + compra.getNumero(), "COMPRA", autor.email());
        }
        financeiro.gerarPagarDeCompra(compra, req.parcelas(), req.primeiroVencimento());
        compra.setStatus(StatusCompra.RECEBIDA);
        auditoria.registrar("Compra", id, "RECEBIMENTO",
                "Compra " + compra.getNumero() + " recebida com " + req.parcelas() + " parcela(s)", autor.email());
        return paraResponse(compra);
    }

    @Transactional
    public CompraResponse cancelar(Long id, UsuarioAutenticado autor) {
        Compra compra = buscar(id);
        exigirTransicao(compra, StatusCompra.CANCELADA);
        compra.setStatus(StatusCompra.CANCELADA);
        auditoria.registrar("Compra", id, "TRANSICAO", "Compra " + compra.getNumero() + " cancelada", autor.email());
        return paraResponse(compra);
    }

    private void exigirTransicao(Compra compra, StatusCompra destino) {
        if (!compra.getStatus().podeIrPara(destino)) {
            throw new ConflitoException("Transição inválida: compra " + compra.getNumero()
                    + " está " + compra.getStatus() + " e não pode ir para " + destino + ".");
        }
    }

    public Compra buscar(Long id) {
        return compras.findById(id)
                .orElseThrow(() -> new NaoEncontradoException("Compra " + id + " não encontrada."));
    }

    public static CompraResponse paraResponse(Compra c) {
        return new CompraResponse(c.getId(), c.getNumero(),
                new FornecedorResumo(c.getFornecedor().getId(), c.getFornecedor().getNome()),
                c.getStatus(),
                c.getItens().stream().map(i -> new ItemCompraResponse(i.getProduto().getId(), i.getProdutoNome(),
                        i.getQuantidade(), i.getCustoUnitario(), i.getSubtotal())).toList(),
                c.getTotal(), c.getObservacao(), c.getCriadoEm());
    }
}
