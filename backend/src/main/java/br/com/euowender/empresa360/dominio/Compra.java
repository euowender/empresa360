package br.com.euowender.empresa360.dominio;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "compras")
public class Compra {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(length = 20, unique = true) private String numero;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "fornecedor_id", nullable = false)
    private Fornecedor fornecedor;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20) private StatusCompra status = StatusCompra.RASCUNHO;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal total = BigDecimal.ZERO;
    @Column(length = 500) private String observacao;
    @Column(name = "criado_por", nullable = false, length = 160) private String criadoPor;
    @Column(name = "criado_em", nullable = false) private LocalDateTime criadoEm;
    @Version @Column(nullable = false) private Long versao;
    @OneToMany(mappedBy = "compra", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ItemCompra> itens = new ArrayList<>();

    public Compra() {}
    public Compra(Fornecedor fornecedor, String observacao, String criadoPor, LocalDateTime criadoEm) {
        this.fornecedor = fornecedor; this.observacao = observacao; this.criadoPor = criadoPor; this.criadoEm = criadoEm;
    }
    public void adicionarItem(ItemCompra item) { item.setCompra(this); itens.add(item); }
    public Long getId() { return id; }
    public String getNumero() { return numero; } public void setNumero(String v) { numero = v; }
    public Fornecedor getFornecedor() { return fornecedor; }
    public StatusCompra getStatus() { return status; } public void setStatus(StatusCompra v) { status = v; }
    public BigDecimal getTotal() { return total; } public void setTotal(BigDecimal v) { total = v; }
    public String getObservacao() { return observacao; }
    public String getCriadoPor() { return criadoPor; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
    public List<ItemCompra> getItens() { return itens; }
}
