package br.com.euowender.empresa360.dominio;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.assertj.core.api.Assertions.assertThat;

class StatusMaquinasTest {

    @ParameterizedTest
    @CsvSource({
            "RASCUNHO, CONFIRMADO, true",
            "RASCUNHO, CANCELADO, true",
            "RASCUNHO, FATURADO, false",
            "RASCUNHO, ENTREGUE, false",
            "RASCUNHO, RASCUNHO, false",
            "CONFIRMADO, FATURADO, true",
            "CONFIRMADO, CANCELADO, true",
            "CONFIRMADO, ENTREGUE, false",
            "CONFIRMADO, RASCUNHO, false",
            "FATURADO, ENTREGUE, true",
            "FATURADO, CANCELADO, true",
            "FATURADO, CONFIRMADO, false",
            "ENTREGUE, CANCELADO, false",
            "ENTREGUE, RASCUNHO, false",
            "CANCELADO, CONFIRMADO, false",
            "CANCELADO, CANCELADO, false"
    })
    void transicoesDoPedido(StatusPedido de, StatusPedido para, boolean permitido) {
        assertThat(de.podeIrPara(para)).isEqualTo(permitido);
    }

    @ParameterizedTest
    @CsvSource({
            "RASCUNHO, ENVIADA, true",
            "RASCUNHO, CANCELADA, true",
            "RASCUNHO, RECEBIDA, false",
            "ENVIADA, RECEBIDA, true",
            "ENVIADA, CANCELADA, true",
            "ENVIADA, RASCUNHO, false",
            "RECEBIDA, CANCELADA, false",
            "CANCELADA, ENVIADA, false"
    })
    void transicoesDaCompra(StatusCompra de, StatusCompra para, boolean permitido) {
        assertThat(de.podeIrPara(para)).isEqualTo(permitido);
    }

    @ParameterizedTest
    @CsvSource({
            "RASCUNHO, false", "CONFIRMADO, true", "FATURADO, true", "ENTREGUE, true", "CANCELADO, false"
    })
    void contaComoVenda(StatusPedido status, boolean esperado) {
        assertThat(status.contaComoVenda()).isEqualTo(esperado);
    }
}
