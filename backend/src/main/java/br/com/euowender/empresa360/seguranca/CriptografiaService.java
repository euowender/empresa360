package br.com.euowender.empresa360.seguranca;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * Criptografia simétrica autenticada (AES-256-GCM) para segredos em repouso,
 * como o secret TOTP do 2FA. Cada registro usa um IV aleatório próprio
 * (12 bytes), gravado junto do texto cifrado.
 *
 * <p>Chave: variável de ambiente {@code APP_ENCRYPTION_KEY} (Base64 de
 * 32 bytes). Se ausente, a chave é derivada do segredo JWT via SHA-256 —
 * conveniente para desenvolvimento, mas em produção defina
 * {@code APP_ENCRYPTION_KEY} própria para separar os domínios de chave.</p>
 *
 * <p>Formato gravado: {@code v1:<base64(iv || textoCifradoComTag)>}. O texto
 * em claro nunca é gravado nem registrado em log.</p>
 */
@Service
public class CriptografiaService {

    private static final String PREFIXO = "v1:";
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;

    private final SecretKeySpec chave;
    private final SecureRandom aleatorio = new SecureRandom();

    public CriptografiaService(@Value("${app.encryption.key:}") String chaveBase64,
                                @Value("${app.jwt.secret}") String segredoJwt) {
        this.chave = new SecretKeySpec(resolverChave(chaveBase64, segredoJwt), "AES");
    }

    private static byte[] resolverChave(String chaveBase64, String segredoJwt) {
        if (chaveBase64 != null && !chaveBase64.isBlank()) {
            byte[] decodificada = Base64.getDecoder().decode(chaveBase64.trim());
            if (decodificada.length != 32) {
                throw new IllegalStateException("APP_ENCRYPTION_KEY deve ser Base64 de 32 bytes (AES-256).");
            }
            return decodificada;
        }
        try {
            return MessageDigest.getInstance("SHA-256")
                    .digest(("empresa360-criptografia:" + segredoJwt).getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            throw new IllegalStateException("Falha ao derivar a chave de criptografia.", e);
        }
    }

    /** Cifra o texto e devolve o formato de armazenamento {@code v1:<base64>}. */
    public String cifrar(String textoClaro) {
        try {
            byte[] iv = new byte[IV_BYTES];
            aleatorio.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, chave, new GCMParameterSpec(TAG_BITS, iv));
            byte[] cifrado = cipher.doFinal(textoClaro.getBytes(StandardCharsets.UTF_8));
            byte[] pacote = new byte[iv.length + cifrado.length];
            System.arraycopy(iv, 0, pacote, 0, iv.length);
            System.arraycopy(cifrado, 0, pacote, iv.length, cifrado.length);
            return PREFIXO + Base64.getEncoder().encodeToString(pacote);
        } catch (Exception e) {
            throw new IllegalStateException("Falha ao cifrar dado sensível.", e);
        }
    }

    /** Decifra um valor no formato {@code v1:<base64>}. Lança exceção se adulterado. */
    public String decifrar(String armazenado) {
        if (armazenado == null || !armazenado.startsWith(PREFIXO)) {
            throw new IllegalStateException("Dado cifrado em formato desconhecido.");
        }
        try {
            byte[] pacote = Base64.getDecoder().decode(armazenado.substring(PREFIXO.length()));
            byte[] iv = java.util.Arrays.copyOfRange(pacote, 0, IV_BYTES);
            byte[] cifrado = java.util.Arrays.copyOfRange(pacote, IV_BYTES, pacote.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, chave, new GCMParameterSpec(TAG_BITS, iv));
            return new String(cipher.doFinal(cifrado), StandardCharsets.UTF_8);
        } catch (Exception e) {
            throw new IllegalStateException("Falha ao decifrar dado sensível.", e);
        }
    }
}
