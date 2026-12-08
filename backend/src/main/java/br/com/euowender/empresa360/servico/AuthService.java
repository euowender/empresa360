package br.com.euowender.empresa360.servico;

import br.com.euowender.empresa360.dominio.Papel;
import br.com.euowender.empresa360.dominio.Usuario;
import br.com.euowender.empresa360.dto.AuthDtos.Codigo2faRequest;
import br.com.euowender.empresa360.dto.AuthDtos.Configurar2faResponse;
import br.com.euowender.empresa360.dto.AuthDtos.LoginRequest;
import br.com.euowender.empresa360.dto.AuthDtos.LoginResponse;
import br.com.euowender.empresa360.dto.AuthDtos.RegistroRequest;
import br.com.euowender.empresa360.dto.AuthDtos.RegistroResponse;
import br.com.euowender.empresa360.dto.AuthDtos.UsuarioDTO;
import br.com.euowender.empresa360.excecao.ConflitoException;
import br.com.euowender.empresa360.repositorio.UsuarioRepository;
import br.com.euowender.empresa360.seguranca.CriptografiaService;
import br.com.euowender.empresa360.seguranca.JwtService;
import br.com.euowender.empresa360.seguranca.TotpService;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Autenticação com cadastro, senha BCrypt e verificação em duas etapas
 * (TOTP). O login com e-mail/senha nunca entrega o JWT de acesso direto:
 * emite um desafio curto (5 min) que só é concluído com o código do
 * aplicativo autenticador — ou, no primeiro acesso, com a configuração do
 * 2FA. O secret TOTP é gravado cifrado (AES-256-GCM).
 */
@Service
public class AuthService {

    /** Tentativas de código permitidas por desafio antes de exigir novo login. */
    static final int MAX_TENTATIVAS_2FA = 5;

    private final UsuarioRepository usuarios;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final TotpService totp;
    private final CriptografiaService criptografia;
    private final Clock relogio;

    /** Tentativas falhas por desafio (jti), em memória: simples e suficiente para instância única. */
    private final Map<String, AtomicInteger> tentativasPorDesafio = new ConcurrentHashMap<>();

    public AuthService(UsuarioRepository usuarios, PasswordEncoder passwordEncoder, JwtService jwtService,
                       TotpService totp, CriptografiaService criptografia, Clock relogio) {
        this.usuarios = usuarios;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.totp = totp;
        this.criptografia = criptografia;
        this.relogio = relogio;
    }

    @Transactional
    public RegistroResponse registrar(RegistroRequest request) {
        String email = request.email().trim().toLowerCase();
        if (usuarios.existsByEmailIgnoreCase(email)) {
            throw new ConflitoException("Já existe uma conta com este e-mail.");
        }
        Usuario usuario = usuarios.save(new Usuario(
                request.nome().trim(), email, passwordEncoder.encode(request.senha()),
                Papel.ADMIN, LocalDateTime.now(relogio)));
        return new RegistroResponse(paraDTO(usuario), true, jwtService.gerarDesafio2fa(usuario));
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        Usuario usuario = usuarios.findByEmailIgnoreCase(request.email().trim())
                .filter(u -> u.isAtivo() && passwordEncoder.matches(request.senha(), u.getSenhaHash()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "E-mail ou senha inválidos."));
        String desafio = jwtService.gerarDesafio2fa(usuario);
        if (usuario.isTotpEnabled()) {
            return new LoginResponse(null, "Bearer", paraDTO(usuario), true, false, desafio);
        }
        return new LoginResponse(null, "Bearer", paraDTO(usuario), false, true, desafio);
    }

    /** Gera um novo secret TOTP (gravado cifrado, ainda inativo) para o usuário do desafio. */
    @Transactional
    public Configurar2faResponse configurar2fa(String desafioToken) {
        Usuario usuario = usuarioDoDesafio(desafioToken);
        if (usuario.isTotpEnabled()) {
            throw new ConflitoException("A verificação em duas etapas já está ativa nesta conta.");
        }
        String secret = totp.gerarSecret();
        usuario.setTotpSecretEncrypted(criptografia.cifrar(secret));
        usuarios.save(usuario);
        String rotulo = URLEncoder.encode("Empresa360:" + usuario.getEmail(), StandardCharsets.UTF_8);
        String otpauthUrl = "otpauth://totp/" + rotulo
                + "?secret=" + secret
                + "&issuer=Empresa360&algorithm=SHA1&digits=6&period=30";
        return new Configurar2faResponse(secret, otpauthUrl);
    }

    /** Confirma o código do secret pendente, ativa o 2FA e entrega o JWT de acesso. */
    @Transactional
    public LoginResponse ativar2fa(Codigo2faRequest request) {
        Claims claims = claimsDoDesafio(request.desafioToken());
        Usuario usuario = usuarioDosClaims(claims);
        if (usuario.isTotpEnabled()) {
            throw new ConflitoException("A verificação em duas etapas já está ativa nesta conta.");
        }
        if (usuario.getTotpSecretEncrypted() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Configure a verificação em duas etapas antes de ativar.");
        }
        validarCodigo(claims, usuario, request.codigo());
        usuario.setTotpEnabled(true);
        usuarios.save(usuario);
        return respostaAcesso(usuario);
    }

    /** Verifica o código TOTP de quem já tem o 2FA ativo e entrega o JWT de acesso. */
    @Transactional(readOnly = true)
    public LoginResponse verificar2fa(Codigo2faRequest request) {
        Claims claims = claimsDoDesafio(request.desafioToken());
        Usuario usuario = usuarioDosClaims(claims);
        if (!usuario.isTotpEnabled() || usuario.getTotpSecretEncrypted() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A verificação em duas etapas ainda não está ativa nesta conta.");
        }
        validarCodigo(claims, usuario, request.codigo());
        return respostaAcesso(usuario);
    }

    private LoginResponse respostaAcesso(Usuario usuario) {
        return new LoginResponse(jwtService.gerar(usuario), "Bearer", paraDTO(usuario), false, false, null);
    }

    private void validarCodigo(Claims claims, Usuario usuario, String codigo) {
        String jti = claims.getId();
        AtomicInteger tentativas = tentativasPorDesafio.computeIfAbsent(jti, k -> new AtomicInteger());
        if (tentativas.get() >= MAX_TENTATIVAS_2FA) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Muitas tentativas incorretas. Faça login novamente para tentar outra vez.");
        }
        String secret = criptografia.decifrar(usuario.getTotpSecretEncrypted());
        if (!totp.validar(secret, codigo)) {
            tentativas.incrementAndGet();
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "Código incorreto. Confira o código do aplicativo autenticador e tente de novo.");
        }
        tentativasPorDesafio.remove(jti);
    }

    private Claims claimsDoDesafio(String desafioToken) {
        try {
            return jwtService.validarDesafio2fa(desafioToken);
        } catch (JwtException | IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "A verificação expirou ou é inválida. Faça login novamente.");
        }
    }

    private Usuario usuarioDoDesafio(String desafioToken) {
        return usuarioDosClaims(claimsDoDesafio(desafioToken));
    }

    private Usuario usuarioDosClaims(Claims claims) {
        Number uid = claims.get("uid", Number.class);
        return usuarios.findById(uid == null ? -1L : uid.longValue())
                .filter(Usuario::isAtivo)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                        "A verificação expirou ou é inválida. Faça login novamente."));
    }

    public static UsuarioDTO paraDTO(Usuario u) {
        return new UsuarioDTO(u.getId(), u.getNome(), u.getEmail(), u.getPapel());
    }
}
