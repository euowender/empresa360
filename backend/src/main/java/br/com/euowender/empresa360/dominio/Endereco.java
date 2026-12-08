package br.com.euowender.empresa360.dominio;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

@Embeddable
public class Endereco {
    @Column(length = 160) private String logradouro;
    @Column(length = 20) private String numero;
    @Column(length = 80) private String complemento;
    @Column(length = 80) private String bairro;
    @Column(length = 80) private String cidade;
    @Column(length = 2) private String uf;
    @Column(length = 9) private String cep;

    public Endereco() {}
    public Endereco(String logradouro, String numero, String complemento, String bairro, String cidade, String uf, String cep) {
        this.logradouro = logradouro; this.numero = numero; this.complemento = complemento;
        this.bairro = bairro; this.cidade = cidade; this.uf = uf; this.cep = cep;
    }
    public String getLogradouro() { return logradouro; }
    public String getNumero() { return numero; }
    public String getComplemento() { return complemento; }
    public String getBairro() { return bairro; }
    public String getCidade() { return cidade; }
    public String getUf() { return uf; }
    public String getCep() { return cep; }
}
