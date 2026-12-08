package br.com.euowender.empresa360.servico;

import br.com.euowender.empresa360.dominio.MovimentacaoEstoque;
import br.com.euowender.empresa360.dominio.Produto;
import br.com.euowender.empresa360.dominio.TipoMovimentacao;
import br.com.euowender.empresa360.dto.ProdutoDtos.MovimentacaoRequest;
import br.com.euowender.empresa360.dto.ProdutoDtos.MovimentacaoResponse;
import br.com.euowender.empresa360.dto.ProdutoDtos.ProdutoRequest;
import br.com.euowender.empresa360.dto.ProdutoDtos.ProdutoResponse;
import br.com.euowender.empresa360.excecao.ConflitoException;
import br.com.euowender.empresa360.excecao.NaoEncontradoException;
import br.com.euowender.empresa360.excecao.RegraNegocioException;
import br.com.euowender.empresa360.repositorio.MovimentacaoRepository;
import br.com.euowender.empresa360.repositorio.ProdutoRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class ProdutoService {

    private final ProdutoRepository produtos;
    private final MovimentacaoRepository movimentacoes;
    private final EstoqueService estoque;
    private final AuditoriaService auditoria;
    private final Clock relogio;

    public ProdutoService(ProdutoRepository produtos, MovimentacaoRepository movimentacoes,
                          EstoqueService estoque, AuditoriaService auditoria, Clock relogio) {
        this.produtos = produtos;
        this.movimentacoes = movimentacoes;
        this.estoque = estoque;
        this.auditoria = auditoria;
        this.relogio = relogio;
    }

    @Transactional(readOnly = true)
    public Page<ProdutoResponse> listar(String busca, boolean abaixoMinimo, Pageable pageable) {
        return produtos.buscar(busca, abaixoMinimo, pageable).map(ProdutoService::paraResponse);
    }

    @Transactional(readOnly = true)
    public ProdutoResponse buscarPorId(Long id) {
        return paraResponse(buscar(id));
    }

    @Transactional
    public ProdutoResponse criar(ProdutoRequest req, String autor) {
        String sku = req.sku().trim().toUpperCase();
        if (produtos.existsBySkuIgnoreCase(sku)) {
            throw new ConflitoException("Já existe produto com o SKU " + sku + ".");
        }
        Produto salvo = produtos.save(new Produto(sku, req.nome().trim(), req.descricao(),
                req.precoVenda().setScale(2, RoundingMode.HALF_UP),
                req.estoqueMinimo() == null ? 0 : req.estoqueMinimo(),
                req.unidade() == null || req.unidade().isBlank() ? "UN" : req.unidade().trim().toUpperCase(),
                LocalDateTime.now(relogio)));
        auditoria.registrar("Produto", salvo.getId(), "CRIACAO", "Produto " + sku + " criado", autor);
        return paraResponse(salvo);
    }

    @Transactional
    public ProdutoResponse atualizar(Long id, ProdutoRequest req, String autor) {
        Produto produto = buscar(id);
        String sku = req.sku().trim().toUpperCase();
        if (produtos.existsBySkuIgnoreCaseAndIdNot(sku, id)) {
            throw new ConflitoException("Já existe produto com o SKU " + sku + ".");
        }
        produto.setSku(sku);
        produto.setNome(req.nome().trim());
        produto.setDescricao(req.descricao());
        produto.setPrecoVenda(req.precoVenda().setScale(2, RoundingMode.HALF_UP));
        produto.setEstoqueMinimo(req.estoqueMinimo() == null ? 0 : req.estoqueMinimo());
        if (req.unidade() != null && !req.unidade().isBlank()) {
            produto.setUnidade(req.unidade().trim().toUpperCase());
        }
        auditoria.registrar("Produto", id, "ATUALIZACAO", "Produto " + sku + " atualizado", autor);
        return paraResponse(produto);
    }

    @Transactional
    public void inativar(Long id, String autor) {
        Produto produto = buscar(id);
        produto.setAtivo(false);
        auditoria.registrar("Produto", id, "INATIVACAO", "Produto " + produto.getSku() + " inativado", autor);
    }

    @Transactional
    public MovimentacaoResponse movimentar(Long produtoId, MovimentacaoRequest req, String autor) {
        Produto produto = buscar(produtoId);
        if (!produto.isAtivo()) {
            throw new RegraNegocioException("Produto inativo não pode receber movimentações.");
        }
        MovimentacaoEstoque mov = switch (req.tipo()) {
            case ENTRADA -> estoque.entrada(produto, req.quantidade(), req.custoUnitario(), req.motivo(), "MANUAL", autor);
            case SAIDA -> estoque.saida(produto, req.quantidade(), req.motivo(), "MANUAL", autor);
            case AJUSTE -> estoque.ajuste(produto, req.quantidade(), req.motivo(), "MANUAL", autor);
        };
        auditoria.registrar("Produto", produtoId, "MOVIMENTACAO_" + req.tipo().name(),
                "Movimentação " + req.tipo() + " de " + req.quantidade() + " em " + produto.getSku(), autor);
        return paraResponse(mov);
    }

    @Transactional(readOnly = true)
    public Page<MovimentacaoResponse> listarMovimentacoes(Long produtoId, Pageable pageable) {
        buscar(produtoId);
        return movimentacoes.findByProdutoIdOrderByCriadoEmDescIdDesc(produtoId, pageable).map(ProdutoService::paraResponse);
    }

    @Transactional(readOnly = true)
    public List<ProdutoResponse> alertas() {
        return produtos.findAbaixoMinimo().stream().map(ProdutoService::paraResponse).toList();
    }

    public Produto buscar(Long id) {
        return produtos.findById(id)
                .orElseThrow(() -> new NaoEncontradoException("Produto " + id + " não encontrado."));
    }

    public static ProdutoResponse paraResponse(Produto p) {
        return new ProdutoResponse(p.getId(), p.getSku(), p.getNome(), p.getDescricao(),
                p.getPrecoVenda(), p.getCustoMedio(), p.getEstoqueAtual(), p.getEstoqueMinimo(),
                p.getUnidade(), p.isAtivo());
    }

    public static MovimentacaoResponse paraResponse(MovimentacaoEstoque m) {
        return new MovimentacaoResponse(m.getId(), m.getProduto().getId(), m.getTipo(), m.getQuantidade(),
                m.getCustoUnitario(), m.getCustoMedioApos(), m.getSaldoApos(), m.getMotivo(),
                m.getOrigem(), m.getUsuario(), m.getCriadoEm());
    }
}
