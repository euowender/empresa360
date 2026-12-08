package br.com.euowender.empresa360.dto;

import br.com.euowender.empresa360.dominio.Endereco;
import br.com.euowender.empresa360.dominio.TipoPessoa;
import br.com.euowender.empresa360.validacao.DocumentoValido;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

public final class PessoaDtos {
    private PessoaDtos() {}

    public record EnderecoDTO(
            @Size(max = 160) String logradouro,
            @Size(max = 20) String numero,
            @Size(max = 80) String complemento,
            @Size(max = 80) String bairro,
            @Size(max = 80) String cidade,
            @Size(max = 2) String uf,
            @Size(max = 9) String cep) {

        public Endereco paraEntidade() {
            return new Endereco(logradouro, numero, complemento, bairro, cidade, uf, cep);
        }

        public static EnderecoDTO de(Endereco e) {
            if (e == null) return null;
            return new EnderecoDTO(e.getLogradouro(), e.getNumero(), e.getComplemento(),
                    e.getBairro(), e.getCidade(), e.getUf(), e.getCep());
        }
    }

    public record PessoaRequest(
            @NotBlank(message = "informe o nome") @Size(max = 160) String nome,
            @NotBlank(message = "informe o documento") @DocumentoValido String documento,
            @NotNull(message = "informe o tipo de pessoa") TipoPessoa tipoPessoa,
            @Email(message = "e-mail inválido") @Size(max = 160) String email,
            @Size(max = 30) String telefone,
            @Valid EnderecoDTO endereco) {}

    public record PessoaResponse(Long id, String nome, String documento, TipoPessoa tipoPessoa,
                                 String email, String telefone, EnderecoDTO endereco,
                                 boolean ativo, LocalDateTime criadoEm) {}
}
