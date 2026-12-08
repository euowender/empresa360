package br.com.euowender.empresa360.servico;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ParcelasUtilTest {

    @ParameterizedTest
    @CsvSource({
            "100.00, 1, 100.00",
            "100.00, 2, 50.00",
            "100.00, 3, 33.33",
            "99.99, 3, 33.33",
            "1000.00, 4, 250.00",
            "10.00, 3, 3.33",
            "0.03, 3, 0.01"
    })
    void parcelaBase(String total, int parcelas, String baseEsperada) {
        List<ParcelasUtil.Parcela> resultado = ParcelasUtil.dividir(
                new BigDecimal(total), parcelas, LocalDate.of(2026, 12, 10));
        assertThat(resultado).hasSize(parcelas);
        assertThat(resultado.get(0).valor()).isEqualByComparingTo(baseEsperada);
    }

    @ParameterizedTest
    @CsvSource({
            "100.00, 3, 33.34",
            "10.00, 3, 3.34",
            "100.00, 6, 16.70",
            "1.00, 3, 0.34"
    })
    void residuoDeCentavosFicaNaUltimaParcela(String total, int parcelas, String ultimaEsperada) {
        List<ParcelasUtil.Parcela> resultado = ParcelasUtil.dividir(
                new BigDecimal(total), parcelas, LocalDate.of(2026, 12, 10));
        assertThat(resultado.get(parcelas - 1).valor()).isEqualByComparingTo(ultimaEsperada);
    }

    @ParameterizedTest
    @CsvSource({
            "100.00, 3", "999.99, 7", "50.00, 12", "1234.56, 5", "10.00, 24"
    })
    void somaDasParcelasFechaOTotal(String total, int parcelas) {
        List<ParcelasUtil.Parcela> resultado = ParcelasUtil.dividir(
                new BigDecimal(total), parcelas, LocalDate.of(2026, 12, 10));
        BigDecimal soma = resultado.stream().map(ParcelasUtil.Parcela::valor).reduce(BigDecimal.ZERO, BigDecimal::add);
        assertThat(soma).isEqualByComparingTo(total);
    }

    @Test
    void vencimentosMensaisAPartirDoPrimeiro() {
        List<ParcelasUtil.Parcela> resultado = ParcelasUtil.dividir(
                new BigDecimal("300.00"), 3, LocalDate.of(2026, 12, 15));
        assertThat(resultado.get(0).vencimento()).isEqualTo(LocalDate.of(2026, 12, 15));
        assertThat(resultado.get(1).vencimento()).isEqualTo(LocalDate.of(2027, 1, 15));
        assertThat(resultado.get(2).vencimento()).isEqualTo(LocalDate.of(2027, 2, 15));
        assertThat(resultado.get(0).numero()).isEqualTo(1);
        assertThat(resultado.get(2).numero()).isEqualTo(3);
    }

    @Test
    void vencimentoEmFimDeMesAjusta() {
        List<ParcelasUtil.Parcela> resultado = ParcelasUtil.dividir(
                new BigDecimal("200.00"), 2, LocalDate.of(2027, 1, 31));
        assertThat(resultado.get(1).vencimento()).isEqualTo(LocalDate.of(2027, 2, 28));
    }

    @Test
    void parcelasMenorQueUmLancaExcecao() {
        assertThatThrownBy(() -> ParcelasUtil.dividir(new BigDecimal("100"), 0, LocalDate.now()))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
