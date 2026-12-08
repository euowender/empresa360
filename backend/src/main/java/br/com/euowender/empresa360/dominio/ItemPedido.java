package br.com.euowender.empresa360.dominio;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "itens_pedido")
public class ItemPedido {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "pedido_id", nullable = false)
    private Pedido pedido;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "produto_id", nullable = false)
    private Produto produto;
    @Column(name = "produto_nome", nullable = false, length = 160) private String produtoNome;
    @Column(nullable = false) private int quantidade;
    @Column(name = "preco_unitario", nullable = false, precision = 19, scale = 2) private BigDecimal precoUnitario;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal subtotal;

    public ItemPedido() {}
    public ItemPedido(Produto produto, int quantidade, BigDecimal precoUnitario) {
        this.produto = produto; this.produtoNome = produto.getNome();
        this.quantidade = quantidade; this.precoUnitario = precoUnitario;
        this.subtotal = precoUnitario.multiply(BigDecimal.valueOf(quantidade));
    }
    public Long getId() { return id; }
    public Pedido getPedido() { return pedido; } public void setPedido(Pedido v) { pedido = v; }
    public Produto getProduto() { return produto; }
    public String getProdutoNome() { return produtoNome; }
    public int getQuantidade() { return quantidade; }
    public BigDecimal getPrecoUnitario() { return precoUnitario; }
    public BigDecimal getSubtotal() { return subtotal; }
}
