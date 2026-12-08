package br.com.euowender.empresa360.dominio;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "auditoria")
public class Auditoria {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, length = 60) private String entidade;
    @Column(name = "entidade_id", nullable = false) private Long entidadeId;
    @Column(nullable = false, length = 60) private String acao;
    @Column(length = 500) private String detalhe;
    @Column(nullable = false, length = 160) private String usuario;
    @Column(name = "registrado_em", nullable = false) private LocalDateTime registradoEm;

    public Auditoria() {}
    public Auditoria(String entidade, Long entidadeId, String acao, String detalhe, String usuario, LocalDateTime registradoEm) {
        this.entidade = entidade; this.entidadeId = entidadeId; this.acao = acao;
        this.detalhe = detalhe; this.usuario = usuario; this.registradoEm = registradoEm;
    }
    public Long getId() { return id; }
    public String getEntidade() { return entidade; }
    public Long getEntidadeId() { return entidadeId; }
    public String getAcao() { return acao; }
    public String getDetalhe() { return detalhe; }
    public String getUsuario() { return usuario; }
    public LocalDateTime getRegistradoEm() { return registradoEm; }
}
