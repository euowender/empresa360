package br.com.euowender.empresa360.dominio;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "contas_financeiras")
public class ContaFinanceira {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 10) private TipoConta tipo;
    @Column(nullable = false, length = 300) private String descricao;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal valor;
    @Column(nullable = false) private LocalDate vencimento;
    /** Status persistido: ABERTA, PAGA ou CANCELADA (VENCIDA é derivada na leitura). */
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20) private StatusConta status = StatusConta.ABERTA;
    @Column(name = "pago_em") private LocalDate pagoEm;
    @Enumerated(EnumType.STRING) @Column(name = "forma_pagamento", length = 20) private FormaPagamento formaPagamento;
    @Enumerated(EnumType.STRING) @Column(name = "origem_tipo", nullable = false, length = 10) private OrigemConta origemTipo;
    @Column(name = "origem_id") private Long origemId;
    @Column(name = "parcela_numero", nullable = false) private int parcelaNumero = 1;
    @Column(name = "total_parcelas", nullable = false) private int totalParcelas = 1;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "cliente_id") private Cliente cliente;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "fornecedor_id") private Fornecedor fornecedor;
    @Column(name = "criado_em", nullable = false) private LocalDateTime criadoEm;
    @Version @Column(nullable = false) private Long versao;

    public ContaFinanceira() {}
    public ContaFinanceira(TipoConta tipo, String descricao, BigDecimal valor, LocalDate vencimento,
                           OrigemConta origemTipo, Long origemId, int parcelaNumero, int totalParcelas,
                           Cliente cliente, Fornecedor fornecedor, LocalDateTime criadoEm) {
        this.tipo = tipo; this.descricao = descricao; this.valor = valor; this.vencimento = vencimento;
        this.origemTipo = origemTipo; this.origemId = origemId; this.parcelaNumero = parcelaNumero;
        this.totalParcelas = totalParcelas; this.cliente = cliente; this.fornecedor = fornecedor; this.criadoEm = criadoEm;
    }
    public StatusConta statusEfetivo(LocalDate hoje) {
        if (status == StatusConta.ABERTA && vencimento.isBefore(hoje)) return StatusConta.VENCIDA;
        return status;
    }
    public Long getId() { return id; }
    public TipoConta getTipo() { return tipo; }
    public String getDescricao() { return descricao; }
    public BigDecimal getValor() { return valor; }
    public LocalDate getVencimento() { return vencimento; }
    public StatusConta getStatus() { return status; } public void setStatus(StatusConta v) { status = v; }
    public LocalDate getPagoEm() { return pagoEm; } public void setPagoEm(LocalDate v) { pagoEm = v; }
    public FormaPagamento getFormaPagamento() { return formaPagamento; } public void setFormaPagamento(FormaPagamento v) { formaPagamento = v; }
    public OrigemConta getOrigemTipo() { return origemTipo; }
    public Long getOrigemId() { return origemId; }
    public int getParcelaNumero() { return parcelaNumero; }
    public int getTotalParcelas() { return totalParcelas; }
    public Cliente getCliente() { return cliente; }
    public Fornecedor getFornecedor() { return fornecedor; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
}
