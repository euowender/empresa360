package br.com.euowender.empresa360.dominio;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.math.RoundingMode;

@Entity
@Table(name = "itens_compra")
public class ItemCompra {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "compra_id", nullable = false)
    private Compra compra;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "produto_id", nullable = false)
    private Produto produto;
    @Column(name = "produto_nome", nullable = false, length = 160) private String produtoNome;
    @Column(nullable = false) private int quantidade;
    @Column(name = "custo_unitario", nullable = false, precision = 19, scale = 4) private BigDecimal custoUnitario;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal subtotal;

    public ItemCompra() {}
    public ItemCompra(Produto produto, int quantidade, BigDecimal custoUnitario) {
        this.produto = produto; this.produtoNome = produto.getNome();
        this.quantidade = quantidade; this.custoUnitario = custoUnitario;
        this.subtotal = custoUnitario.multiply(BigDecimal.valueOf(quantidade)).setScale(2, RoundingMode.HALF_UP);
    }
    public Long getId() { return id; }
    public Compra getCompra() { return compra; } public void setCompra(Compra v) { compra = v; }
    public Produto getProduto() { return produto; }
    public String getProdutoNome() { return produtoNome; }
    public int getQuantidade() { return quantidade; }
    public BigDecimal getCustoUnitario() { return custoUnitario; }
    public BigDecimal getSubtotal() { return subtotal; }
}
