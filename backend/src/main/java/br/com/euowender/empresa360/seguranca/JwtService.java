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

    public String gerar(Usuario usuario) {
        Instant agora = relogio.instant();
        return Jwts.builder()
                .subject(usuario.getEmail())
                .claim("nome", usuario.getNome())
                .claim("papel", usuario.getPapel().name())
                .claim("uid", usuario.getId())
                .issuedAt(Date.from(agora))
                .expiration(Date.from(agora.plusSeconds(expiracaoHoras * 3600)))
                .signWith(chave)
                .compact();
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
