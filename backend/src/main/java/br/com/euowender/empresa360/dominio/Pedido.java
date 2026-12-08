package br.com.euowender.empresa360.dominio;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "pedidos")
public class Pedido {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(length = 20, unique = true) private String numero;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "cliente_id", nullable = false)
    private Cliente cliente;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20) private StatusPedido status = StatusPedido.RASCUNHO;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal subtotal = BigDecimal.ZERO;
    @Column(name = "desconto_percentual", nullable = false, precision = 5, scale = 2) private BigDecimal descontoPercentual = BigDecimal.ZERO;
    @Column(name = "desconto_valor", nullable = false, precision = 19, scale = 2) private BigDecimal descontoValor = BigDecimal.ZERO;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal total = BigDecimal.ZERO;
    @Column(length = 500) private String observacao;
    @Column(name = "criado_por", nullable = false, length = 160) private String criadoPor;
    @Column(name = "criado_em", nullable = false) private LocalDateTime criadoEm;
    @Version @Column(nullable = false) private Long versao;
    @OneToMany(mappedBy = "pedido", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ItemPedido> itens = new ArrayList<>();
    @OneToMany(mappedBy = "pedido", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("ocorridoEm ASC, id ASC")
    private List<HistoricoPedido> historico = new ArrayList<>();

    public Pedido() {}
    public Pedido(Cliente cliente, BigDecimal descontoPercentual, String observacao, String criadoPor, LocalDateTime criadoEm) {
        this.cliente = cliente; this.descontoPercentual = descontoPercentual;
        this.observacao = observacao; this.criadoPor = criadoPor; this.criadoEm = criadoEm;
    }
    public void adicionarItem(ItemPedido item) { item.setPedido(this); itens.add(item); }
    public void registrarHistorico(StatusPedido anterior, StatusPedido novo, LocalDateTime em, String por) {
        historico.add(new HistoricoPedido(this, anterior, novo, em, por));
    }
    public Long getId() { return id; }
    public String getNumero() { return numero; } public void setNumero(String v) { numero = v; }
    public Cliente getCliente() { return cliente; }
    public StatusPedido getStatus() { return status; } public void setStatus(StatusPedido v) { status = v; }
    public BigDecimal getSubtotal() { return subtotal; } public void setSubtotal(BigDecimal v) { subtotal = v; }
    public BigDecimal getDescontoPercentual() { return descontoPercentual; }
    public BigDecimal getDescontoValor() { return descontoValor; } public void setDescontoValor(BigDecimal v) { descontoValor = v; }
    public BigDecimal getTotal() { return total; } public void setTotal(BigDecimal v) { total = v; }
    public String getObservacao() { return observacao; }
    public String getCriadoPor() { return criadoPor; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
    public List<ItemPedido> getItens() { return itens; }
    public List<HistoricoPedido> getHistorico() { return historico; }
}
