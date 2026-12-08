package br.com.euowender.empresa360.servico;

import br.com.euowender.empresa360.dominio.MovimentacaoEstoque;
import br.com.euowender.empresa360.dominio.Produto;
import br.com.euowender.empresa360.dominio.TipoMovimentacao;
import br.com.euowender.empresa360.excecao.ConflitoException;
import br.com.euowender.empresa360.excecao.RegraNegocioException;
import br.com.euowender.empresa360.repositorio.MovimentacaoRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class EstoqueServiceTest {

    @Mock MovimentacaoRepository movimentacoes;

    EstoqueService servico;
    Produto produto;

    @BeforeEach
    void preparar() {
        servico = new EstoqueService(movimentacoes,
                Clock.fixed(Instant.parse("2026-12-08T13:00:00Z"), ZoneId.of("America/Sao_Paulo")));
        produto = new Produto("SKU-1", "Produto", null, new BigDecimal("100.00"), 5, "UN", LocalDateTime.now());
        when(movimentacoes.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    @ParameterizedTest
    @CsvSource({
            "0, 0, 10, 10.00, 10.0000",
            "10, 10.00, 10, 20.00, 15.0000",
            "10, 10.00, 30, 20.00, 17.5000",
            "5, 8.00, 5, 12.00, 10.0000",
            "100, 5.00, 1, 105.00, 5.9901",
            "3, 10.00, 3, 11.00, 10.5000",
            "7, 3.33, 3, 3.34, 3.3330"
    })
    void custoMedioPonderado(int saldo, String custoAtual, int qtd, String custoEntrada, String esperado) {
        BigDecimal resultado = EstoqueService.custoMedioPonderado(saldo, new BigDecimal(custoAtual), qtd, new BigDecimal(custoEntrada));
        assertThat(resultado).isEqualByComparingTo(esperado);
    }

    @Test
    void entradaAtualizaSaldoECustoMedio() {
        servico.entrada(produto, 10, new BigDecimal("10.00"), "compra", "COMPRA", "estoque@test.local");
        assertThat(produto.getEstoqueAtual()).isEqualTo(10);
        assertThat(produto.getCustoMedio()).isEqualByComparingTo("10.0000");

        MovimentacaoEstoque mov = servico.entrada(produto, 10, new BigDecimal("20.00"), "compra 2", "COMPRA", "estoque@test.local");
        assertThat(produto.getEstoqueAtual()).isEqualTo(20);
        assertThat(produto.getCustoMedio()).isEqualByComparingTo("15.0000");
        assertThat(mov.getTipo()).isEqualTo(TipoMovimentacao.ENTRADA);
        assertThat(mov.getQuantidade()).isEqualTo(10);
        assertThat(mov.getSaldoApos()).isEqualTo(20);
        assertThat(mov.getCustoMedioApos()).isEqualByComparingTo("15.0000");
    }

    @Test
    void entradaSemCustoEhRecusada() {
        assertThatThrownBy(() -> servico.entrada(produto, 5, null, "x", "MANUAL", "u"))
                .isInstanceOf(RegraNegocioException.class);
        assertThatThrownBy(() -> servico.entrada(produto, 5, BigDecimal.ZERO, "x", "MANUAL", "u"))
                .isInstanceOf(RegraNegocioException.class);
    }

    @Test
    void entradaComQuantidadeNaoPositivaEhRecusada() {
        assertThatThrownBy(() -> servico.entrada(produto, 0, BigDecimal.TEN, "x", "MANUAL", "u"))
                .isInstanceOf(RegraNegocioException.class);
        assertThatThrownBy(() -> servico.entrada(produto, -1, BigDecimal.TEN, "x", "MANUAL", "u"))
                .isInstanceOf(RegraNegocioException.class);
    }

    @Test
    void saidaReduzSaldoSemAlterarCustoMedio() {
        servico.entrada(produto, 10, new BigDecimal("10.00"), "compra", "COMPRA", "u");
        MovimentacaoEstoque mov = servico.saida(produto, 4, "venda", "PEDIDO", "u");
        assertThat(produto.getEstoqueAtual()).isEqualTo(6);
        assertThat(produto.getCustoMedio()).isEqualByComparingTo("10.0000");
        assertThat(mov.getQuantidade()).isEqualTo(-4);
        assertThat(mov.getSaldoApos()).isEqualTo(6);
    }

    @Test
    void saidaSemSaldoLancaConflitoENaoAlteraNada() {
        servico.entrada(produto, 3, new BigDecimal("10.00"), "compra", "COMPRA", "u");
        assertThatThrownBy(() -> servico.saida(produto, 4, "venda", "PEDIDO", "u"))
                .isInstanceOf(ConflitoException.class)
                .hasMessageContaining("Estoque insuficiente");
        assertThat(produto.getEstoqueAtual()).isEqualTo(3);
    }

    @Test
    void saidaDoSaldoExatoZeraEstoque() {
        servico.entrada(produto, 5, new BigDecimal("10.00"), "compra", "COMPRA", "u");
        servico.saida(produto, 5, "venda", "PEDIDO", "u");
        assertThat(produto.getEstoqueAtual()).isEqualTo(0);
        assertThatThrownBy(() -> servico.saida(produto, 1, "venda", "PEDIDO", "u"))
                .isInstanceOf(ConflitoException.class);
    }

    @Test
    void ajusteDefineSaldoAbsoluto() {
        servico.entrada(produto, 10, new BigDecimal("10.00"), "compra", "COMPRA", "u");
        MovimentacaoEstoque mov = servico.ajuste(produto, 7, "inventário", "MANUAL", "u");
        assertThat(produto.getEstoqueAtual()).isEqualTo(7);
        assertThat(mov.getQuantidade()).isEqualTo(-3);
        assertThat(mov.getTipo()).isEqualTo(TipoMovimentacao.AJUSTE);

        MovimentacaoEstoque mov2 = servico.ajuste(produto, 12, "inventário 2", "MANUAL", "u");
        assertThat(produto.getEstoqueAtual()).isEqualTo(12);
        assertThat(mov2.getQuantidade()).isEqualTo(5);
    }

    @Test
    void ajusteNegativoEhRecusado() {
        assertThatThrownBy(() -> servico.ajuste(produto, -1, "x", "MANUAL", "u"))
                .isInstanceOf(RegraNegocioException.class);
    }

    @Test
    void estornoDevolveAoEstoquePeloCustoMedio() {
        servico.entrada(produto, 10, new BigDecimal("10.00"), "compra", "COMPRA", "u");
        servico.saida(produto, 4, "venda", "PEDIDO", "u");
        servico.estornarSaida(produto, 4, "cancelamento", "PEDIDO", "u");
        assertThat(produto.getEstoqueAtual()).isEqualTo(10);
        assertThat(produto.getCustoMedio()).isEqualByComparingTo("10.0000");
    }

    @Test
    void abaixoDoMinimoQuandoSaldoIgualAoMinimo() {
        produto.setEstoqueMinimo(5);
        produto.setEstoqueAtual(5);
        assertThat(produto.abaixoDoMinimo()).isTrue();
        produto.setEstoqueAtual(6);
        assertThat(produto.abaixoDoMinimo()).isFalse();
    }
}
