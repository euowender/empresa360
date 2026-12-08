package br.com.euowender.empresa360.dto;

import br.com.euowender.empresa360.dominio.FormaPagamento;
import br.com.euowender.empresa360.dominio.OrigemConta;
import br.com.euowender.empresa360.dominio.StatusConta;
import br.com.euowender.empresa360.dominio.TipoConta;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class FinanceiroDtos {
    private FinanceiroDtos() {}

    public record ContaRequest(
            @NotBlank(message = "informe a descrição") @Size(max = 300) String descricao,
            @NotNull(message = "informe o valor")
            @DecimalMin(value = "0.01", message = "o valor deve ser positivo") BigDecimal valor,
            @NotNull(message = "informe o vencimento") LocalDate vencimento) {}

    public record BaixaRequest(
            @NotNull(message = "informe a data do pagamento") LocalDate pagoEm,
            @NotNull(message = "informe a forma de pagamento") FormaPagamento formaPagamento) {}

    public record ContaResponse(Long id, TipoConta tipo, String descricao, BigDecimal valor,
                                LocalDate vencimento, StatusConta status, LocalDate pagoEm,
                                FormaPagamento formaPagamento, OrigemConta origemTipo, Long origemId,
                                int parcelaNumero, int totalParcelas, Long diasAtraso) {}

    public record MesFluxo(String mes, BigDecimal entradas, BigDecimal saidas, BigDecimal saldo) {}

    public record FluxoCaixaResponse(List<MesFluxo> realizado, List<MesFluxo> previsto) {}

    public record InadimplenciaResponse(BigDecimal total, int quantidade, List<ContaResponse> contas) {}
}
