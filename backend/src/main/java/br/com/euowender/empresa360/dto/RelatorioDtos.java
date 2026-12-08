package br.com.euowender.empresa360.dto;

import java.math.BigDecimal;

public final class RelatorioDtos {
    private RelatorioDtos() {}

    public record DashboardResponse(BigDecimal vendasMes, long pedidosMes, BigDecimal ticketMedio,
                                    BigDecimal contasReceberAbertas, BigDecimal contasPagarAbertas,
                                    long produtosAbaixoMinimo, long totalClientes, long totalProdutos) {}

    public record VendaPeriodo(String periodo, BigDecimal totalVendas, long quantidadePedidos) {}

    public record TopProduto(Long produtoId, String nome, long quantidadeVendida, BigDecimal receita) {}

    public record TopCliente(Long clienteId, String nome, BigDecimal totalComprado, long pedidos) {}

    public record AuditoriaResponse(Long id, String entidade, Long entidadeId, String acao,
                                    String detalhe, String usuario, java.time.LocalDateTime em) {}
}
