package br.com.euowender.empresa360.servico;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** Divide um total em parcelas mensais; o resíduo de centavos fica na última parcela. */
public final class ParcelasUtil {

    private ParcelasUtil() {}

    public record Parcela(int numero, BigDecimal valor, LocalDate vencimento) {}

    public static List<Parcela> dividir(BigDecimal total, int parcelas, LocalDate primeiroVencimento) {
        if (parcelas < 1) throw new IllegalArgumentException("parcelas deve ser ao menos 1");
        BigDecimal base = total.divide(BigDecimal.valueOf(parcelas), 2, RoundingMode.DOWN);
        List<Parcela> resultado = new ArrayList<>();
        for (int i = 1; i <= parcelas; i++) {
            BigDecimal valor = i < parcelas ? base
                    : total.subtract(base.multiply(BigDecimal.valueOf(parcelas - 1L))).setScale(2, RoundingMode.HALF_UP);
            resultado.add(new Parcela(i, valor, primeiroVencimento.plusMonths(i - 1L)));
        }
        return resultado;
    }
}
