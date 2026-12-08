package br.com.euowender.empresa360.dto;

import br.com.euowender.empresa360.dominio.StatusPedido;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class PedidoDtos {
    private PedidoDtos() {}

    public record ItemPedidoRequest(
            @NotNull(message = "informe o produto") Long produtoId,
            @NotNull(message = "informe a quantidade")
            @Min(value = 1, message = "a quantidade deve ser ao menos 1") Integer quantidade) {}

    public record PedidoRequest(
            @NotNull(message = "informe o cliente") Long clienteId,
            @NotEmpty(message = "informe ao menos um item") @Valid List<ItemPedidoRequest> itens,
            @DecimalMin(value = "0", message = "o desconto não pode ser negativo")
            @DecimalMax(value = "100", message = "o desconto não pode passar de 100%") BigDecimal descontoPercentual,
            @Size(max = 500) String observacao) {}

    public record FaturarRequest(
            @NotNull(message = "informe o número de parcelas")
            @Min(value = 1, message = "parcelas deve ser ao menos 1")
            @Max(value = 24, message = "parcelas deve ser no máximo 24") Integer parcelas,
            @NotNull(message = "informe o primeiro vencimento") LocalDate primeiroVencimento) {}

    public record ClienteResumo(Long id, String nome) {}

    public record ItemPedidoResponse(Long produtoId, String produtoNome, int quantidade,
                                     BigDecimal precoUnitario, BigDecimal subtotal) {}

    public record HistoricoResponse(StatusPedido statusAnterior, StatusPedido statusNovo,
                                    LocalDateTime em, String por) {}

    public record PedidoResponse(Long id, String numero, ClienteResumo cliente, StatusPedido status,
                                 List<ItemPedidoResponse> itens, BigDecimal subtotal,
                                 BigDecimal descontoPercentual, BigDecimal descontoValor, BigDecimal total,
                                 String observacao, LocalDateTime criadoEm, List<HistoricoResponse> historico) {}
}
