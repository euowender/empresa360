package br.com.euowender.empresa360.servico;

import br.com.euowender.empresa360.dominio.*;
import br.com.euowender.empresa360.dto.FinanceiroDtos.BaixaRequest;
import br.com.euowender.empresa360.dto.FinanceiroDtos.ContaRequest;
import br.com.euowender.empresa360.excecao.ConflitoException;
import br.com.euowender.empresa360.excecao.NaoEncontradoException;
import br.com.euowender.empresa360.repositorio.ContaRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class FinanceiroServiceTest {

    @Mock ContaRepository contas;
    @Mock AuditoriaService auditoria;

    FinanceiroService servico;

    @BeforeEach
    void preparar() {
        // "Hoje" fixo: 2026-12-08
        servico = new FinanceiroService(contas, auditoria,
                Clock.fixed(Instant.parse("2026-12-08T13:00:00Z"), ZoneId.of("America/Sao_Paulo")));
        when(contas.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    private ContaFinanceira conta(StatusConta status, LocalDate vencimento) {
        ContaFinanceira c = new ContaFinanceira(TipoConta.RECEBER, "Teste", new BigDecimal("100.00"),
                vencimento, OrigemConta.MANUAL, null, 1, 1, null, null, LocalDateTime.now());
        c.setStatus(status);
        return c;
    }

    @Test
    void contaAbertaVencidaApareceComoVencidaComDiasDeAtraso() {
        var dto = servico.paraResponse(conta(StatusConta.ABERTA, LocalDate.of(2026, 12, 1)));
        assertThat(dto.status()).isEqualTo(StatusConta.VENCIDA);
        assertThat(dto.diasAtraso()).isEqualTo(7L);
    }

    @Test
    void contaAbertaAVencerNaoTemAtraso() {
        var dto = servico.paraResponse(conta(StatusConta.ABERTA, LocalDate.of(2026, 12, 20)));
        assertThat(dto.status()).isEqualTo(StatusConta.ABERTA);
        assertThat(dto.diasAtraso()).isNull();
    }

    @Test
    void contaVencendoHojeNaoEstaVencida() {
        var dto = servico.paraResponse(conta(StatusConta.ABERTA, LocalDate.of(2026, 12, 8)));
        assertThat(dto.status()).isEqualTo(StatusConta.ABERTA);
    }

    @Test
    void contaPagaNaoViraVencida() {
        var dto = servico.paraResponse(conta(StatusConta.PAGA, LocalDate.of(2026, 11, 1)));
        assertThat(dto.status()).isEqualTo(StatusConta.PAGA);
        assertThat(dto.diasAtraso()).isNull();
    }

    @Test
    void baixarMarcaPagaComDataEForma() {
        ContaFinanceira c = conta(StatusConta.ABERTA, LocalDate.of(2026, 12, 20));
        when(contas.findById(1L)).thenReturn(Optional.of(c));
        var dto = servico.baixar(1L, TipoConta.RECEBER,
                new BaixaRequest(LocalDate.of(2026, 12, 8), FormaPagamento.PIX), "fin@test.local");
        assertThat(dto.status()).isEqualTo(StatusConta.PAGA);
        assertThat(dto.pagoEm()).isEqualTo(LocalDate.of(2026, 12, 8));
        assertThat(dto.formaPagamento()).isEqualTo(FormaPagamento.PIX);
    }

    @Test
    void baixarDuasVezesEhConflito() {
        ContaFinanceira c = conta(StatusConta.PAGA, LocalDate.of(2026, 12, 20));
        when(contas.findById(1L)).thenReturn(Optional.of(c));
        assertThatThrownBy(() -> servico.baixar(1L, TipoConta.RECEBER,
                new BaixaRequest(LocalDate.now(), FormaPagamento.PIX), "u"))
                .isInstanceOf(ConflitoException.class).hasMessageContaining("já foi baixada");
    }

    @Test
    void baixarCanceladaEhConflito() {
        ContaFinanceira c = conta(StatusConta.CANCELADA, LocalDate.of(2026, 12, 20));
        when(contas.findById(1L)).thenReturn(Optional.of(c));
        assertThatThrownBy(() -> servico.baixar(1L, TipoConta.RECEBER,
                new BaixaRequest(LocalDate.now(), FormaPagamento.PIX), "u"))
                .isInstanceOf(ConflitoException.class);
    }

    @Test
    void baixarComTipoErradoEhNaoEncontrado() {
        ContaFinanceira c = conta(StatusConta.ABERTA, LocalDate.of(2026, 12, 20));
        when(contas.findById(1L)).thenReturn(Optional.of(c));
        assertThatThrownBy(() -> servico.baixar(1L, TipoConta.PAGAR,
                new BaixaRequest(LocalDate.now(), FormaPagamento.PIX), "u"))
                .isInstanceOf(NaoEncontradoException.class);
    }

    @Test
    void lancamentoManualNasceAbertoComOrigemManual() {
        var dto = servico.lancarManual(TipoConta.PAGAR,
                new ContaRequest("Aluguel", new BigDecimal("1500.00"), LocalDate.of(2026, 12, 15)), "fin@test.local");
        assertThat(dto.status()).isEqualTo(StatusConta.ABERTA);
        assertThat(dto.origemTipo()).isEqualTo(OrigemConta.MANUAL);
        assertThat(dto.parcelaNumero()).isEqualTo(1);
        assertThat(dto.totalParcelas()).isEqualTo(1);
    }

    @Test
    void gerarReceberDePedidoCriaParcelas() {
        Cliente cliente = new Cliente("Cliente", "52998224725", TipoPessoa.FISICA, null, null, null, LocalDateTime.now());
        Pedido pedido = new Pedido(cliente, BigDecimal.ZERO, null, "v", LocalDateTime.now());
        pedido.setNumero("PV-0007");
        pedido.setTotal(new BigDecimal("300.00"));
        List<ContaFinanceira> geradas = servico.gerarReceberDePedido(pedido, 3, LocalDate.of(2027, 1, 10));
        assertThat(geradas).hasSize(3);
        assertThat(geradas.get(0).getValor()).isEqualByComparingTo("100.00");
        assertThat(geradas.get(0).getDescricao()).contains("PV-0007");
        assertThat(geradas.get(2).getVencimento()).isEqualTo(LocalDate.of(2027, 3, 10));
        assertThat(geradas.get(0).getOrigemTipo()).isEqualTo(OrigemConta.PEDIDO);
    }

    @Test
    void cancelarAbertasDaOrigemIgnoraPagas() {
        ContaFinanceira aberta = conta(StatusConta.ABERTA, LocalDate.of(2027, 1, 10));
        ContaFinanceira paga = conta(StatusConta.PAGA, LocalDate.of(2027, 1, 10));
        when(contas.findByOrigemTipoAndOrigemIdOrderByParcelaNumeroAsc(OrigemConta.PEDIDO, 7L))
                .thenReturn(List.of(aberta, paga));
        int canceladas = servico.cancelarAbertasDaOrigem(OrigemConta.PEDIDO, 7L);
        assertThat(canceladas).isEqualTo(1);
        assertThat(aberta.getStatus()).isEqualTo(StatusConta.CANCELADA);
        assertThat(paga.getStatus()).isEqualTo(StatusConta.PAGA);
    }

    @Test
    void agruparFluxoSomaEntradasESaidasPorMes() {
        List<Object[]> linhas = List.of(
                new Object[]{2026, 12, TipoConta.RECEBER, new BigDecimal("500.00")},
                new Object[]{2026, 12, TipoConta.PAGAR, new BigDecimal("200.00")},
                new Object[]{2027, 1, TipoConta.RECEBER, new BigDecimal("100.00")});
        var meses = FinanceiroService.agrupar(linhas);
        assertThat(meses).hasSize(2);
        assertThat(meses.get(0).mes()).isEqualTo("2026-12");
        assertThat(meses.get(0).entradas()).isEqualByComparingTo("500.00");
        assertThat(meses.get(0).saidas()).isEqualByComparingTo("200.00");
        assertThat(meses.get(0).saldo()).isEqualByComparingTo("300.00");
        assertThat(meses.get(1).saldo()).isEqualByComparingTo("100.00");
    }

    @Test
    void inadimplenciaSomaVencidas() {
        when(contas.findByTipoAndStatusAndVencimentoBeforeOrderByVencimentoAsc(
                TipoConta.RECEBER, StatusConta.ABERTA, LocalDate.of(2026, 12, 8)))
                .thenReturn(List.of(conta(StatusConta.ABERTA, LocalDate.of(2026, 12, 1)),
                        conta(StatusConta.ABERTA, LocalDate.of(2026, 11, 20))));
        var resposta = servico.inadimplencia();
        assertThat(resposta.quantidade()).isEqualTo(2);
        assertThat(resposta.total()).isEqualByComparingTo("200.00");
        assertThat(resposta.contas().get(0).diasAtraso()).isEqualTo(7L);
    }
}
