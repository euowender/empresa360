package br.com.euowender.empresa360.dominio;

import java.util.Map;
import java.util.Set;

public enum StatusCompra {
    RASCUNHO, ENVIADA, RECEBIDA, CANCELADA;

    private static final Map<StatusCompra, Set<StatusCompra>> TRANSICOES = Map.of(
            RASCUNHO, Set.of(ENVIADA, CANCELADA),
            ENVIADA, Set.of(RECEBIDA, CANCELADA),
            RECEBIDA, Set.of(),
            CANCELADA, Set.of());

    public boolean podeIrPara(StatusCompra destino) {
        return TRANSICOES.getOrDefault(this, Set.of()).contains(destino);
    }
}
