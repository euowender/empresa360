package br.com.euowender.empresa360.controle;

import br.com.euowender.empresa360.dto.AuthDtos.LoginRequest;
import br.com.euowender.empresa360.dto.AuthDtos.LoginResponse;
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
@Tag(name = "Auth", description = "Login e usuário atual")
public class AuthController {

    private final AuthService auth;

    public AuthController(AuthService auth) { this.auth = auth; }

    @PostMapping("/login")
    @Operation(summary = "Autentica e retorna o JWT")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        return auth.login(request);
    }

    @GetMapping("/eu")
    @Operation(summary = "Retorna o usuário autenticado")
    public UsuarioDTO eu(@AuthenticationPrincipal UsuarioAutenticado usuario) {
        if (usuario == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Não autenticado.");
        return new UsuarioDTO(usuario.id(), usuario.nome(), usuario.email(), usuario.papel());
    }
}
