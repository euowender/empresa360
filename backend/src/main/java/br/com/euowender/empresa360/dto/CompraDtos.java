package br.com.euowender.empresa360.dto;

import br.com.euowender.empresa360.dominio.StatusCompra;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class CompraDtos {
    private CompraDtos() {}

    public record ItemCompraRequest(
            @NotNull(message = "informe o produto") Long produtoId,
            @NotNull(message = "informe a quantidade")
            @Min(value = 1, message = "a quantidade deve ser ao menos 1") Integer quantidade,
            @NotNull(message = "informe o custo unitário")
            @DecimalMin(value = "0.0001", message = "o custo unitário deve ser positivo") BigDecimal custoUnitario) {}

    public record CompraRequest(
            @NotNull(message = "informe o fornecedor") Long fornecedorId,
            @NotEmpty(message = "informe ao menos um item") @Valid List<ItemCompraRequest> itens,
            @Size(max = 500) String observacao) {}

    public record ReceberCompraRequest(
            @NotNull(message = "informe o número de parcelas")
            @Min(value = 1, message = "parcelas deve ser ao menos 1")
            @Max(value = 24, message = "parcelas deve ser no máximo 24") Integer parcelas,
            @NotNull(message = "informe o primeiro vencimento") LocalDate primeiroVencimento) {}

    public record FornecedorResumo(Long id, String nome) {}

    public record ItemCompraResponse(Long produtoId, String produtoNome, int quantidade,
                                     BigDecimal custoUnitario, BigDecimal subtotal) {}

    public record CompraResponse(Long id, String numero, FornecedorResumo fornecedor, StatusCompra status,
                                 List<ItemCompraResponse> itens, BigDecimal total, String observacao,
                                 LocalDateTime criadoEm) {}
}
