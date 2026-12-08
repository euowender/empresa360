package br.com.euowender.empresa360.seguranca;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.*;

class TotpServiceTest {

    private final TotpService totp = new TotpService(Clock.fixed(Instant.ofEpochSecond(59), ZoneOffset.UTC));

    // Vetores oficiais do RFC 4226 (HOTP): chave ASCII "12345678901234567890".
    @Test
    void hotpSegueVetoresDoRfc4226() {
        byte[] chave = "12345678901234567890".getBytes(StandardCharsets.US_ASCII);
        String[] esperado = {"755224", "287082", "359152", "969429", "338314",
                "254676", "287922", "162583", "399871", "520489"};
        for (int contador = 0; contador < esperado.length; contador++) {
            assertEquals(esperado[contador], TotpService.hotp(chave, contador, 6), "contador " + contador);
        }
    }

    // Vetor do RFC 6238: T=59s, SHA-1 → 94287082 (8 dígitos); em 6 dígitos, 287082.
    @Test
    void totpSegueVetorDoRfc6238() {
        String secret = TotpService.codificarBase32("12345678901234567890".getBytes(StandardCharsets.US_ASCII));
        assertEquals("287082", totp.gerarCodigo(secret, Instant.ofEpochSecond(59)));
    }

    @Test
    void janelaAceitaUmPassoParaCadaLado() {
        String secret = totp.gerarSecret();
        Instant base = Instant.ofEpochSecond(1_700_000_010L);
        String codigo = totp.gerarCodigo(secret, base);
        assertTrue(totp.validar(secret, codigo, base));
        assertTrue(totp.validar(secret, codigo, base.plusSeconds(30)));
        assertTrue(totp.validar(secret, codigo, base.minusSeconds(30)));
        assertFalse(totp.validar(secret, codigo, base.plusSeconds(120)));
    }

    @Test
    void codigoErradoOuMalformadoFalha() {
        String secret = totp.gerarSecret();
        Instant base = Instant.ofEpochSecond(1_700_000_010L);
        String certo = totp.gerarCodigo(secret, base);
        String errado = certo.equals("000000") ? "000001" : "000000";
        assertFalse(totp.validar(secret, errado, base));
        assertFalse(totp.validar(secret, "12345", base));
        assertFalse(totp.validar(secret, "abcdef", base));
        assertFalse(totp.validar(secret, null, base));
    }

    @Test
    void secretGeradoTem160BitsEmBase32() {
        String secret = totp.gerarSecret();
        assertEquals(32, secret.length());
        assertEquals(20, TotpService.decodificarBase32(secret).length);
        assertNotEquals(secret, totp.gerarSecret());
    }

    @Test
    void base32FazRoundTrip() {
        byte[] dados = "empresa360-2fa".getBytes(StandardCharsets.UTF_8);
        assertArrayEquals(dados, TotpService.decodificarBase32(TotpService.codificarBase32(dados)));
    }
}
