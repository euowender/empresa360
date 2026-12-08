package br.com.euowender.empresa360.dto;

import br.com.euowender.empresa360.dominio.Papel;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public final class AuthDtos {
    private AuthDtos() {}

    public record LoginRequest(
            @NotBlank(message = "informe o e-mail") @Email(message = "e-mail inválido") String email,
            @NotBlank(message = "informe a senha") String senha) {}

    public record UsuarioDTO(Long id, String nome, String email, Papel papel) {}

    public record LoginResponse(String token, String tipo, UsuarioDTO usuario) {}
}
