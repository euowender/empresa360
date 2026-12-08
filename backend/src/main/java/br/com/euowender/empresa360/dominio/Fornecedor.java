package br.com.euowender.empresa360.dominio;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "fornecedores")
public class Fornecedor {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, length = 160) private String nome;
    @Column(nullable = false, length = 14, unique = true) private String documento;
    @Enumerated(EnumType.STRING) @Column(name = "tipo_pessoa", nullable = false, length = 10) private TipoPessoa tipoPessoa;
    @Column(length = 160) private String email;
    @Column(length = 30) private String telefone;
    @Embedded private Endereco endereco;
    @Column(nullable = false) private boolean ativo = true;
    @Column(name = "criado_em", nullable = false) private LocalDateTime criadoEm;
    @Version @Column(nullable = false) private Long versao;

    public Fornecedor() {}
    public Fornecedor(String nome, String documento, TipoPessoa tipoPessoa, String email, String telefone, Endereco endereco, LocalDateTime criadoEm) {
        this.nome = nome; this.documento = documento; this.tipoPessoa = tipoPessoa;
        this.email = email; this.telefone = telefone; this.endereco = endereco; this.criadoEm = criadoEm;
    }
    public Long getId() { return id; }
    public String getNome() { return nome; } public void setNome(String v) { nome = v; }
    public String getDocumento() { return documento; } public void setDocumento(String v) { documento = v; }
    public TipoPessoa getTipoPessoa() { return tipoPessoa; } public void setTipoPessoa(TipoPessoa v) { tipoPessoa = v; }
    public String getEmail() { return email; } public void setEmail(String v) { email = v; }
    public String getTelefone() { return telefone; } public void setTelefone(String v) { telefone = v; }
    public Endereco getEndereco() { return endereco; } public void setEndereco(Endereco v) { endereco = v; }
    public boolean isAtivo() { return ativo; } public void setAtivo(boolean v) { ativo = v; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
}
