package br.com.euowender.empresa360.dto;

import br.com.euowender.empresa360.dominio.TipoMovimentacao;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public final class ProdutoDtos {
    private ProdutoDtos() {}

    public record ProdutoRequest(
            @NotBlank(message = "informe o SKU") @Size(max = 40) String sku,
            @NotBlank(message = "informe o nome") @Size(max = 160) String nome,
            @Size(max = 500) String descricao,
            @NotNull(message = "informe o preço de venda")
            @DecimalMin(value = "0.00", message = "o preço de venda não pode ser negativo") BigDecimal precoVenda,
            @Min(value = 0, message = "o estoque mínimo não pode ser negativo") Integer estoqueMinimo,
            @Size(max = 10) String unidade) {}

    public record ProdutoResponse(Long id, String sku, String nome, String descricao,
                                  BigDecimal precoVenda, BigDecimal custoMedio,
                                  int estoqueAtual, int estoqueMinimo, String unidade, boolean ativo) {}

    public record MovimentacaoRequest(
            @NotNull(message = "informe o tipo de movimentação") TipoMovimentacao tipo,
            @NotNull(message = "informe a quantidade")
            @Min(value = 0, message = "a quantidade não pode ser negativa") Integer quantidade,
            @DecimalMin(value = "0.0001", message = "o custo unitário deve ser positivo") BigDecimal custoUnitario,
            @Size(max = 300) String motivo) {}

    public record MovimentacaoResponse(Long id, Long produtoId, TipoMovimentacao tipo, int quantidade,
                                       BigDecimal custoUnitario, BigDecimal custoMedioApos, int saldoApos,
                                       String motivo, String origem, String usuario, LocalDateTime criadoEm) {}
}
