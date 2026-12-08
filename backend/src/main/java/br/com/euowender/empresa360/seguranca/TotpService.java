package br.com.euowender.empresa360.seguranca;

import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;

/**
 * TOTP (RFC 6238) sobre HOTP (RFC 4226), implementado apenas com a biblioteca
 * padrão do Java: HMAC-SHA1, códigos de 6 dígitos, passo de 30 segundos e
 * janela de aceitação de ±1 passo. Secrets são gerados com 160 bits de
 * entropia (SecureRandom) e codificados em Base32 (RFC 4648).
 */
@Service
public class TotpService {

    public static final int DIGITOS = 6;
    public static final long PASSO_SEGUNDOS = 30;
    public static final int JANELA_PASSOS = 1;

    private static final String ALFABETO_BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    private static final int BYTES_SECRET = 20; // 160 bits

    private final Clock relogio;
    private final SecureRandom aleatorio = new SecureRandom();

    public TotpService(Clock relogio) {
        this.relogio = relogio;
    }

    /** Gera um novo secret TOTP em Base32 (32 caracteres, sem padding). */
    public String gerarSecret() {
        byte[] bytes = new byte[BYTES_SECRET];
        aleatorio.nextBytes(bytes);
        return codificarBase32(bytes);
    }

    /** Código TOTP para o instante atual. */
    public String gerarCodigoAtual(String secretBase32) {
        return gerarCodigo(secretBase32, relogio.instant());
    }

    /** Código TOTP (6 dígitos) para um instante específico. */
    public String gerarCodigo(String secretBase32, Instant instante) {
        long contador = Math.floorDiv(instante.getEpochSecond(), PASSO_SEGUNDOS);
        return hotp(decodificarBase32(secretBase32), contador, DIGITOS);
    }

    /** Valida o código no instante atual, aceitando ±1 passo de tolerância. */
    public boolean validar(String secretBase32, String codigo) {
        return validar(secretBase32, codigo, relogio.instant());
    }

    /** Valida o código em um instante específico, aceitando ±1 passo. */
    public boolean validar(String secretBase32, String codigo, Instant instante) {
        if (secretBase32 == null || codigo == null || !codigo.matches("\\d{" + DIGITOS + "}")) {
            return false;
        }
        byte[] chave = decodificarBase32(secretBase32);
        long contador = Math.floorDiv(instante.getEpochSecond(), PASSO_SEGUNDOS);
        boolean ok = false;
        for (long passo = contador - JANELA_PASSOS; passo <= contador + JANELA_PASSOS; passo++) {
            String esperado = hotp(chave, passo, DIGITOS);
            // Comparação em tempo constante para não vazar o código por timing.
            ok |= MessageDigest.isEqual(
                    esperado.getBytes(java.nio.charset.StandardCharsets.US_ASCII),
                    codigo.getBytes(java.nio.charset.StandardCharsets.US_ASCII));
        }
        return ok;
    }

    /** HOTP (RFC 4226): HMAC-SHA1 do contador de 8 bytes com truncamento dinâmico. */
    static String hotp(byte[] chave, long contador, int digitos) {
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(chave, "HmacSHA1"));
            byte[] hash = mac.doFinal(ByteBuffer.allocate(8).putLong(contador).array());
            int deslocamento = hash[hash.length - 1] & 0x0f;
            int binario = ((hash[deslocamento] & 0x7f) << 24)
                    | ((hash[deslocamento + 1] & 0xff) << 16)
                    | ((hash[deslocamento + 2] & 0xff) << 8)
                    | (hash[deslocamento + 3] & 0xff);
            int modulo = (int) Math.pow(10, digitos);
            return String.format("%0" + digitos + "d", binario % modulo);
        } catch (Exception e) {
            throw new IllegalStateException("Falha ao gerar código TOTP.", e);
        }
    }

    static String codificarBase32(byte[] dados) {
        StringBuilder resultado = new StringBuilder();
        int buffer = 0;
        int bits = 0;
        for (byte b : dados) {
            buffer = (buffer << 8) | (b & 0xff);
            bits += 8;
            while (bits >= 5) {
                resultado.append(ALFABETO_BASE32.charAt((buffer >>> (bits - 5)) & 0x1f));
                bits -= 5;
            }
        }
        if (bits > 0) {
            resultado.append(ALFABETO_BASE32.charAt((buffer << (5 - bits)) & 0x1f));
        }
        return resultado.toString();
    }

    static byte[] decodificarBase32(String texto) {
        String limpo = texto == null ? "" : texto.replaceAll("[=\\s-]", "").toUpperCase();
        java.io.ByteArrayOutputStream saida = new java.io.ByteArrayOutputStream();
        int buffer = 0;
        int bits = 0;
        for (char c : limpo.toCharArray()) {
            int valor = ALFABETO_BASE32.indexOf(c);
            if (valor < 0) throw new IllegalArgumentException("Secret Base32 inválido.");
            buffer = (buffer << 5) | valor;
            bits += 5;
            if (bits >= 8) {
                saida.write((buffer >>> (bits - 8)) & 0xff);
                bits -= 8;
            }
        }
        return saida.toByteArray();
    }
}
