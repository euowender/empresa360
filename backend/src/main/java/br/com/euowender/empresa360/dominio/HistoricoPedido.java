package br.com.euowender.empresa360.dominio;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "historico_pedidos")
public class HistoricoPedido {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "pedido_id", nullable = false)
    private Pedido pedido;
    @Enumerated(EnumType.STRING) @Column(name = "status_anterior", length = 20) private StatusPedido statusAnterior;
    @Enumerated(EnumType.STRING) @Column(name = "status_novo", nullable = false, length = 20) private StatusPedido statusNovo;
    @Column(name = "ocorrido_em", nullable = false) private LocalDateTime ocorridoEm;
    @Column(nullable = false, length = 160) private String usuario;

    public HistoricoPedido() {}
    public HistoricoPedido(Pedido pedido, StatusPedido statusAnterior, StatusPedido statusNovo, LocalDateTime ocorridoEm, String usuario) {
        this.pedido = pedido; this.statusAnterior = statusAnterior; this.statusNovo = statusNovo;
        this.ocorridoEm = ocorridoEm; this.usuario = usuario;
    }
    public Long getId() { return id; }
    public StatusPedido getStatusAnterior() { return statusAnterior; }
    public StatusPedido getStatusNovo() { return statusNovo; }
    public LocalDateTime getOcorridoEm() { return ocorridoEm; }
    public String getUsuario() { return usuario; }
}
