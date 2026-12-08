package br.com.euowender.empresa360.dto;

import br.com.euowender.empresa360.dominio.Papel;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

public final class UsuarioDtos {
    private UsuarioDtos() {}

    public record UsuarioRequest(
            @NotBlank(message = "informe o nome") @Size(max = 120) String nome,
            @NotBlank(message = "informe o e-mail") @Email(message = "e-mail inválido") String email,
            @NotBlank(message = "informe a senha") @Size(min = 6, message = "a senha deve ter ao menos 6 caracteres") String senha,
            @NotNull(message = "informe o papel") Papel papel) {}

    public record UsuarioUpdateRequest(
            @NotBlank(message = "informe o nome") @Size(max = 120) String nome,
            @NotBlank(message = "informe o e-mail") @Email(message = "e-mail inválido") String email,
            @Size(min = 6, message = "a senha deve ter ao menos 6 caracteres") String senha,
            @NotNull(message = "informe o papel") Papel papel) {}

    public record AtivoRequest(@NotNull(message = "informe o campo ativo") Boolean ativo) {}

    public record UsuarioResponse(Long id, String nome, String email, Papel papel, boolean ativo, LocalDateTime criadoEm) {}
}
