package br.com.euowender.empresa360.dominio;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "movimentacoes_estoque")
public class MovimentacaoEstoque {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "produto_id", nullable = false)
    private Produto produto;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 10) private TipoMovimentacao tipo;
    /** Delta aplicado ao saldo (positivo em entradas, negativo em saídas). */
    @Column(nullable = false) private int quantidade;
    @Column(name = "custo_unitario", precision = 19, scale = 4) private BigDecimal custoUnitario;
    @Column(name = "custo_medio_apos", nullable = false, precision = 19, scale = 4) private BigDecimal custoMedioApos;
    @Column(name = "saldo_apos", nullable = false) private int saldoApos;
    @Column(length = 300) private String motivo;
    @Column(nullable = false, length = 30) private String origem;
    @Column(nullable = false, length = 160) private String usuario;
    @Column(name = "criado_em", nullable = false) private LocalDateTime criadoEm;

    public MovimentacaoEstoque() {}
    public MovimentacaoEstoque(Produto produto, TipoMovimentacao tipo, int quantidade, BigDecimal custoUnitario,
                               BigDecimal custoMedioApos, int saldoApos, String motivo, String origem,
                               String usuario, LocalDateTime criadoEm) {
        this.produto = produto; this.tipo = tipo; this.quantidade = quantidade; this.custoUnitario = custoUnitario;
        this.custoMedioApos = custoMedioApos; this.saldoApos = saldoApos; this.motivo = motivo;
        this.origem = origem; this.usuario = usuario; this.criadoEm = criadoEm;
    }
    public Long getId() { return id; }
    public Produto getProduto() { return produto; }
    public TipoMovimentacao getTipo() { return tipo; }
    public int getQuantidade() { return quantidade; }
    public BigDecimal getCustoUnitario() { return custoUnitario; }
    public BigDecimal getCustoMedioApos() { return custoMedioApos; }
    public int getSaldoApos() { return saldoApos; }
    public String getMotivo() { return motivo; }
    public String getOrigem() { return origem; }
    public String getUsuario() { return usuario; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
}
