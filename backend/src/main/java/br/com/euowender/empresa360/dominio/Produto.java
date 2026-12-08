package br.com.euowender.empresa360.dominio;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "produtos")
public class Produto {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, length = 40, unique = true) private String sku;
    @Column(nullable = false, length = 160) private String nome;
    @Column(length = 500) private String descricao;
    @Column(name = "preco_venda", nullable = false, precision = 19, scale = 2) private BigDecimal precoVenda;
    @Column(name = "custo_medio", nullable = false, precision = 19, scale = 4) private BigDecimal custoMedio = BigDecimal.ZERO;
    @Column(name = "estoque_atual", nullable = false) private int estoqueAtual = 0;
    @Column(name = "estoque_minimo", nullable = false) private int estoqueMinimo = 0;
    @Column(nullable = false, length = 10) private String unidade = "UN";
    @Column(nullable = false) private boolean ativo = true;
    @Column(name = "criado_em", nullable = false) private LocalDateTime criadoEm;
    @Version @Column(nullable = false) private Long versao;

    public Produto() {}
    public Produto(String sku, String nome, String descricao, BigDecimal precoVenda, int estoqueMinimo, String unidade, LocalDateTime criadoEm) {
        this.sku = sku; this.nome = nome; this.descricao = descricao; this.precoVenda = precoVenda;
        this.estoqueMinimo = estoqueMinimo; this.unidade = unidade; this.criadoEm = criadoEm;
    }
    public boolean abaixoDoMinimo() { return estoqueAtual <= estoqueMinimo; }
    public Long getId() { return id; }
    public String getSku() { return sku; } public void setSku(String v) { sku = v; }
    public String getNome() { return nome; } public void setNome(String v) { nome = v; }
    public String getDescricao() { return descricao; } public void setDescricao(String v) { descricao = v; }
    public BigDecimal getPrecoVenda() { return precoVenda; } public void setPrecoVenda(BigDecimal v) { precoVenda = v; }
    public BigDecimal getCustoMedio() { return custoMedio; } public void setCustoMedio(BigDecimal v) { custoMedio = v; }
    public int getEstoqueAtual() { return estoqueAtual; } public void setEstoqueAtual(int v) { estoqueAtual = v; }
    public int getEstoqueMinimo() { return estoqueMinimo; } public void setEstoqueMinimo(int v) { estoqueMinimo = v; }
    public String getUnidade() { return unidade; } public void setUnidade(String v) { unidade = v; }
    public boolean isAtivo() { return ativo; } public void setAtivo(boolean v) { ativo = v; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
}
