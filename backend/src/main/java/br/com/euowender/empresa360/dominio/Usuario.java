package br.com.euowender.empresa360.dominio;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "usuarios")
public class Usuario {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, length = 120) private String nome;
    @Column(nullable = false, length = 160, unique = true) private String email;
    @Column(name = "senha_hash", nullable = false, length = 100) private String senhaHash;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20) private Papel papel;
    @Column(nullable = false) private boolean ativo = true;
    /** Secret TOTP cifrado com AES-256-GCM (nunca em claro). Nulo até configurar o 2FA. */
    @Column(name = "totp_secret_encrypted", length = 255) private String totpSecretEncrypted;
    @Column(name = "totp_enabled", nullable = false) private boolean totpEnabled = false;
    @Column(name = "criado_em", nullable = false) private LocalDateTime criadoEm;
    @Version @Column(nullable = false) private Long versao;

    public Usuario() {}
    public Usuario(String nome, String email, String senhaHash, Papel papel, LocalDateTime criadoEm) {
        this.nome = nome; this.email = email; this.senhaHash = senhaHash; this.papel = papel; this.criadoEm = criadoEm;
    }
    public Long getId() { return id; }
    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getSenhaHash() { return senhaHash; }
    public void setSenhaHash(String senhaHash) { this.senhaHash = senhaHash; }
    public Papel getPapel() { return papel; }
    public void setPapel(Papel papel) { this.papel = papel; }
    public String getTotpSecretEncrypted() { return totpSecretEncrypted; }
    public void setTotpSecretEncrypted(String totpSecretEncrypted) { this.totpSecretEncrypted = totpSecretEncrypted; }
    public boolean isTotpEnabled() { return totpEnabled; }
    public void setTotpEnabled(boolean totpEnabled) { this.totpEnabled = totpEnabled; }
    public boolean isAtivo() { return ativo; }
    public void setAtivo(boolean ativo) { this.ativo = ativo; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
}
