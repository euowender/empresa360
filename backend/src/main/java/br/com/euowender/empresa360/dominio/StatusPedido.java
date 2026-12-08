package br.com.euowender.empresa360.dominio;

import java.util.Map;
import java.util.Set;

/** Máquina de estados do pedido de venda. */
public enum StatusPedido {
    RASCUNHO, CONFIRMADO, FATURADO, ENTREGUE, CANCELADO;

    private static final Map<StatusPedido, Set<StatusPedido>> TRANSICOES = Map.of(
            RASCUNHO, Set.of(CONFIRMADO, CANCELADO),
            CONFIRMADO, Set.of(FATURADO, CANCELADO),
            FATURADO, Set.of(ENTREGUE, CANCELADO),
            ENTREGUE, Set.of(),
            CANCELADO, Set.of());

    public boolean podeIrPara(StatusPedido destino) {
        return TRANSICOES.getOrDefault(this, Set.of()).contains(destino);
    }

    /** Pedidos que contam como venda (estoque baixado). */
    public boolean contaComoVenda() {
        return this == CONFIRMADO || this == FATURADO || this == ENTREGUE;
    }
}
