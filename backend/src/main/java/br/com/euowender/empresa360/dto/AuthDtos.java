package br.com.euowender.empresa360.dto;

import br.com.euowender.empresa360.dominio.Papel;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class AuthDtos {
    private AuthDtos() {}

    public record LoginRequest(
            @NotBlank(message = "informe o e-mail") @Email(message = "e-mail inválido") String email,
            @NotBlank(message = "informe a senha") String senha) {}

    public record RegistroRequest(
            @NotBlank(message = "informe o nome") @Size(max = 120, message = "nome muito longo") String nome,
            @NotBlank(message = "informe o e-mail") @Email(message = "e-mail inválido") String email,
            @NotBlank(message = "informe a senha")
            @Size(min = 8, message = "a senha deve ter ao menos 8 caracteres") String senha) {}

    public record DesafioRequest(
            @NotBlank(message = "desafio de verificação ausente") String desafioToken) {}

    public record Codigo2faRequest(
            @NotBlank(message = "desafio de verificação ausente") String desafioToken,
            @NotBlank(message = "informe o código de 6 dígitos")
            @Pattern(regexp = "\\d{6}", message = "o código deve ter 6 dígitos") String codigo) {}

    public record UsuarioDTO(Long id, String nome, String email, Papel papel) {}

    /**
     * Resposta do login/ativação/verificação. Quando o segundo fator é
     * exigido, {@code token} vem nulo e o cliente usa {@code desafioToken}
     * (válido por 5 minutos) nos endpoints /api/auth/2fa/*.
     */
    public record LoginResponse(String token, String tipo, UsuarioDTO usuario,
                                boolean requer2fa, boolean requerConfigurar2fa, String desafioToken) {}

    /** Resposta do cadastro: conta criada, falta configurar o 2FA. */
    public record RegistroResponse(UsuarioDTO usuario, boolean requerConfigurar2fa, String desafioToken) {}

    /** Secret TOTP (mostrado uma única vez para cadastro no autenticador) e URL otpauth. */
    public record Configurar2faResponse(String secret, String otpauthUrl) {}
}
