package br.com.euowender.empresa360.seguranca;

import br.com.euowender.empresa360.dominio.Papel;
import br.com.euowender.empresa360.dominio.Usuario;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Date;

/** Emissão e validação de JWT HS256 (HMAC-SHA256), stateless. */
@Service
public class JwtService {

    private final SecretKey chave;
    private final long expiracaoHoras;
    private final Clock relogio;

    public JwtService(@Value("${app.jwt.secret}") String segredo,
                      @Value("${app.jwt.expiracao-horas:8}") long expiracaoHoras,
                      Clock relogio) {
        if (segredo == null || segredo.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("app.jwt.secret deve ter pelo menos 32 bytes");
        }
        this.chave = Keys.hmacShaKeyFor(segredo.getBytes(StandardCharsets.UTF_8));
        this.expiracaoHoras = expiracaoHoras;
        this.relogio = relogio;
    }

    /** Propósito do token de acesso completo (claim {@code proposito}). */
    public static final String PROPOSITO_ACESSO = "acesso";
    /** Propósito do token de desafio 2FA: NÃO autentica requisições da API. */
    public static final String PROPOSITO_2FA = "2fa";
    /** Validade do desafio 2FA: 5 minutos. */
    public static final long DESAFIO_2FA_SEGUNDOS = 300;

    public String gerar(Usuario usuario) {
        Instant agora = relogio.instant();
        return Jwts.builder()
                .subject(usuario.getEmail())
                .claim("nome", usuario.getNome())
                .claim("papel", usuario.getPapel().name())
                .claim("uid", usuario.getId())
                .claim("proposito", PROPOSITO_ACESSO)
                .issuedAt(Date.from(agora))
                .expiration(Date.from(agora.plusSeconds(expiracaoHoras * 3600)))
                .signWith(chave)
                .compact();
    }

    /**
     * Token curto de desafio 2FA (5 min), emitido após e-mail/senha corretos.
     * Só serve para os endpoints /api/auth/2fa/*; o filtro de autenticação o
     * rejeita como token de acesso.
     */
    public String gerarDesafio2fa(Usuario usuario) {
        return gerarDesafio2fa(usuario, relogio.instant(), DESAFIO_2FA_SEGUNDOS);
    }

    /** Variante com instante/TTL explícitos (usada em testes de expiração). */
    public String gerarDesafio2fa(Usuario usuario, Instant agora, long ttlSegundos) {
        return Jwts.builder()
                .subject(usuario.getEmail())
                .claim("uid", usuario.getId())
                .claim("proposito", PROPOSITO_2FA)
                .id(java.util.UUID.randomUUID().toString())
                .issuedAt(Date.from(agora))
                .expiration(Date.from(agora.plusSeconds(ttlSegundos)))
                .signWith(chave)
                .compact();
    }

    /** Valida um token de desafio 2FA e devolve suas claims. */
    public Claims validarDesafio2fa(String token) {
        Claims claims = validar(token);
        if (!PROPOSITO_2FA.equals(claims.get("proposito", String.class))) {
            throw new io.jsonwebtoken.JwtException("Token não é um desafio 2FA.");
        }
        return claims;
    }

    /** Verdadeiro se o token é de acesso (tokens antigos sem a claim contam como acesso). */
    public boolean ehTokenDeAcesso(Claims claims) {
        String proposito = claims.get("proposito", String.class);
        return proposito == null || PROPOSITO_ACESSO.equals(proposito);
    }

    public Claims validar(String token) {
        return Jwts.parser()
                .verifyWith(chave)
                .clock(() -> Date.from(relogio.instant()))
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public UsuarioAutenticado autenticadoDe(Claims claims) {
        Number uid = claims.get("uid", Number.class);
        return new UsuarioAutenticado(
                uid == null ? null : uid.longValue(),
                claims.getSubject(),
                claims.get("nome", String.class),
                Papel.valueOf(claims.get("papel", String.class)));
    }
}
