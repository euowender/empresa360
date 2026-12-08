package br.com.euowender.empresa360.controle;

import br.com.euowender.empresa360.dto.AuthDtos.Codigo2faRequest;
import br.com.euowender.empresa360.dto.AuthDtos.Configurar2faResponse;
import br.com.euowender.empresa360.dto.AuthDtos.DesafioRequest;
import br.com.euowender.empresa360.dto.AuthDtos.LoginRequest;
import br.com.euowender.empresa360.dto.AuthDtos.LoginResponse;
import br.com.euowender.empresa360.dto.AuthDtos.RegistroRequest;
import br.com.euowender.empresa360.dto.AuthDtos.RegistroResponse;
import br.com.euowender.empresa360.dto.AuthDtos.UsuarioDTO;
import br.com.euowender.empresa360.seguranca.UsuarioAutenticado;
import br.com.euowender.empresa360.servico.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Auth", description = "Cadastro, login com verificação em duas etapas (2FA) e usuário atual")
public class AuthController {

    private final AuthService auth;

    public AuthController(AuthService auth) { this.auth = auth; }

    @PostMapping("/registro")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Cria uma conta (papel ADMIN) e inicia a configuração do 2FA")
    public RegistroResponse registrar(@Valid @RequestBody RegistroRequest request) {
        return auth.registrar(request);
    }

    @PostMapping("/login")
    @Operation(summary = "Valida e-mail/senha e emite o desafio de verificação em duas etapas")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        return auth.login(request);
    }

    @PostMapping("/2fa/configurar")
    @Operation(summary = "Gera o secret TOTP (QR code) para configurar o autenticador")
    public Configurar2faResponse configurar2fa(@Valid @RequestBody DesafioRequest request) {
        return auth.configurar2fa(request.desafioToken());
    }

    @PostMapping("/2fa/ativar")
    @Operation(summary = "Confirma o código, ativa o 2FA e retorna o JWT de acesso")
    public LoginResponse ativar2fa(@Valid @RequestBody Codigo2faRequest request) {
        return auth.ativar2fa(request);
    }

    @PostMapping("/2fa/verificar")
    @Operation(summary = "Verifica o código TOTP e retorna o JWT de acesso")
    public LoginResponse verificar2fa(@Valid @RequestBody Codigo2faRequest request) {
        return auth.verificar2fa(request);
    }

    @GetMapping("/eu")
    @Operation(summary = "Retorna o usuário autenticado")
    public UsuarioDTO eu(@AuthenticationPrincipal UsuarioAutenticado usuario) {
        if (usuario == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Não autenticado.");
        return new UsuarioDTO(usuario.id(), usuario.nome(), usuario.email(), usuario.papel());
    }
}
