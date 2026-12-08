package br.com.euowender.empresa360.validacao;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;

class DocumentoUtilTest {

    @ParameterizedTest
    @ValueSource(strings = {"52998224725", "11144477735", "39053344705", "28625587887", "74697131401", "15350946056"})
    void cpfValidoComDigitosVerificadoresCorretos(String cpf) {
        assertThat(DocumentoUtil.cpfValido(cpf)).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {"529.982.247-25", "111.444.777-35", "390.533.447-05"})
    void cpfValidoComFormatacao(String cpf) {
        assertThat(DocumentoUtil.cpfValido(cpf)).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {"52998224724", "52998224715", "11111111111", "00000000000", "12345678901",
            "5299822472", "529982247255", "", "abcdefghijk", "99999999999"})
    void cpfInvalido(String cpf) {
        assertThat(DocumentoUtil.cpfValido(cpf)).isFalse();
    }

    @ParameterizedTest
    @ValueSource(strings = {"11222333000181", "04252011000110", "33000167000101", "60701190000104",
            "12345678000195", "99888777000100"})
    void cnpjValidoComDigitosVerificadoresCorretos(String cnpj) {
        assertThat(DocumentoUtil.cnpjValido(cnpj)).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {"11.222.333/0001-81", "04.252.011/0001-10"})
    void cnpjValidoComFormatacao(String cnpj) {
        assertThat(DocumentoUtil.cnpjValido(cnpj)).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {"11222333000180", "11222333000171", "11111111111111", "00000000000000",
            "1122233300018", "112223330001811", "12345678000194"})
    void cnpjInvalido(String cnpj) {
        assertThat(DocumentoUtil.cnpjValido(cnpj)).isFalse();
    }

    @Test
    void documentoValidoDespachaPorTamanho() {
        assertThat(DocumentoUtil.documentoValido("52998224725")).isTrue();
        assertThat(DocumentoUtil.documentoValido("11222333000181")).isTrue();
        assertThat(DocumentoUtil.documentoValido("52998224724")).isFalse();
        assertThat(DocumentoUtil.documentoValido("123")).isFalse();
        assertThat(DocumentoUtil.documentoValido(null)).isFalse();
    }

    @Test
    void apenasDigitosRemoveFormatacao() {
        assertThat(DocumentoUtil.apenasDigitos("529.982.247-25")).isEqualTo("52998224725");
        assertThat(DocumentoUtil.apenasDigitos("11.222.333/0001-81")).isEqualTo("11222333000181");
        assertThat(DocumentoUtil.apenasDigitos(null)).isEqualTo("");
        assertThat(DocumentoUtil.apenasDigitos("")).isEqualTo("");
    }

    @Test
    void cpfNaoEhAceitoComoCnpjEViceVersa() {
        assertThat(DocumentoUtil.cnpjValido("52998224725")).isFalse();
        assertThat(DocumentoUtil.cpfValido("11222333000181")).isFalse();
    }
}
