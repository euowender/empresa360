package br.com.euowender.empresa360.servico;

import br.com.euowender.empresa360.dominio.MovimentacaoEstoque;
import br.com.euowender.empresa360.dominio.Produto;
import br.com.euowender.empresa360.dominio.TipoMovimentacao;
import br.com.euowender.empresa360.excecao.ConflitoException;
import br.com.euowender.empresa360.excecao.RegraNegocioException;
import br.com.euowender.empresa360.repositorio.MovimentacaoRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDateTime;

/**
 * Regras de estoque: saldo nunca negativo, custo médio ponderado nas entradas
 * e trilha auditável de movimentações.
 */
@Service
public class EstoqueService {

    private final MovimentacaoRepository movimentacoes;
    private final Clock relogio;

    public EstoqueService(MovimentacaoRepository movimentacoes, Clock relogio) {
        this.movimentacoes = movimentacoes;
        this.relogio = relogio;
    }

    /** Entrada com recálculo do custo médio ponderado. */
    @Transactional
    public MovimentacaoEstoque entrada(Produto produto, int quantidade, BigDecimal custoUnitario,
                                       String motivo, String origem, String usuario) {
        if (quantidade <= 0) throw new RegraNegocioException("A quantidade da entrada deve ser positiva.");
        if (custoUnitario == null || custoUnitario.signum() <= 0) {
            throw new RegraNegocioException("O custo unitário é obrigatório e deve ser positivo em entradas.");
        }
        int saldoAnterior = produto.getEstoqueAtual();
        BigDecimal novoCustoMedio = custoMedioPonderado(saldoAnterior, produto.getCustoMedio(), quantidade, custoUnitario);
        produto.setEstoqueAtual(saldoAnterior + quantidade);
        produto.setCustoMedio(novoCustoMedio);
        return registrar(produto, TipoMovimentacao.ENTRADA, quantidade, custoUnitario, motivo, origem, usuario);
    }

    /** Saída; sem saldo suficiente lança conflito (409) e nada é alterado. */
    @Transactional
    public MovimentacaoEstoque saida(Produto produto, int quantidade, String motivo, String origem, String usuario) {
        if (quantidade <= 0) throw new RegraNegocioException("A quantidade da saída deve ser positiva.");
        if (quantidade > produto.getEstoqueAtual()) {
            throw new ConflitoException("Estoque insuficiente para " + produto.getNome()
                    + ": saldo atual " + produto.getEstoqueAtual() + ", saída solicitada " + quantidade + ".");
        }
        produto.setEstoqueAtual(produto.getEstoqueAtual() - quantidade);
        return registrar(produto, TipoMovimentacao.SAIDA, -quantidade, produto.getCustoMedio(), motivo, origem, usuario);
    }

    /** Ajuste de inventário: define o saldo absoluto (contagem física). */
    @Transactional
    public MovimentacaoEstoque ajuste(Produto produto, int saldoAlvo, String motivo, String origem, String usuario) {
        if (saldoAlvo < 0) throw new RegraNegocioException("O saldo do ajuste não pode ser negativo.");
        int delta = saldoAlvo - produto.getEstoqueAtual();
        produto.setEstoqueAtual(saldoAlvo);
        return registrar(produto, TipoMovimentacao.AJUSTE, delta, produto.getCustoMedio(), motivo, origem, usuario);
    }

    /** Estorno de uma saída (ex.: cancelamento de pedido): devolve ao estoque pelo custo médio atual. */
    @Transactional
    public MovimentacaoEstoque estornarSaida(Produto produto, int quantidade, String motivo, String origem, String usuario) {
        if (quantidade <= 0) throw new RegraNegocioException("A quantidade do estorno deve ser positiva.");
        produto.setEstoqueAtual(produto.getEstoqueAtual() + quantidade);
        return registrar(produto, TipoMovimentacao.ENTRADA, quantidade, produto.getCustoMedio(), motivo, origem, usuario);
    }

    public static BigDecimal custoMedioPonderado(int saldoAnterior, BigDecimal custoMedioAnterior,
                                                 int quantidadeEntrada, BigDecimal custoEntrada) {
        int novoSaldo = saldoAnterior + quantidadeEntrada;
        if (novoSaldo == 0) return BigDecimal.ZERO.setScale(4);
        BigDecimal total = custoMedioAnterior.multiply(BigDecimal.valueOf(saldoAnterior))
                .add(custoEntrada.multiply(BigDecimal.valueOf(quantidadeEntrada)));
        return total.divide(BigDecimal.valueOf(novoSaldo), 4, RoundingMode.HALF_UP);
    }

    private MovimentacaoEstoque registrar(Produto produto, TipoMovimentacao tipo, int delta, BigDecimal custoUnitario,
                                          String motivo, String origem, String usuario) {
        return movimentacoes.save(new MovimentacaoEstoque(produto, tipo, delta, custoUnitario,
                produto.getCustoMedio(), produto.getEstoqueAtual(), motivo, origem, usuario, LocalDateTime.now(relogio)));
    }
}
