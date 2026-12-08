package br.com.euowender.empresa360.servico;

import br.com.euowender.empresa360.dominio.Usuario;
import br.com.euowender.empresa360.dto.AuthDtos.LoginRequest;
import br.com.euowender.empresa360.dto.AuthDtos.LoginResponse;
import br.com.euowender.empresa360.dto.AuthDtos.UsuarioDTO;
import br.com.euowender.empresa360.repositorio.UsuarioRepository;
import br.com.euowender.empresa360.seguranca.JwtService;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {

    private final UsuarioRepository usuarios;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UsuarioRepository usuarios, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.usuarios = usuarios;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        Usuario usuario = usuarios.findByEmailIgnoreCase(request.email())
                .filter(u -> u.isAtivo() && passwordEncoder.matches(request.senha(), u.getSenhaHash()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "E-mail ou senha inválidos."));
        return new LoginResponse(jwtService.gerar(usuario), "Bearer", paraDTO(usuario));
    }

    public static UsuarioDTO paraDTO(Usuario u) {
        return new UsuarioDTO(u.getId(), u.getNome(), u.getEmail(), u.getPapel());
    }
}
