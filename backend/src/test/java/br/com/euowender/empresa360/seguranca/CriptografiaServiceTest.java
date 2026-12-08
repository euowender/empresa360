package br.com.euowender.empresa360.seguranca;

import org.junit.jupiter.api.Test;

import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;

class CriptografiaServiceTest {

    private static final String SEGREDO_JWT = "segredo-de-teste-com-mais-de-32-caracteres";

    @Test
    void roundTripRecuperaOTexto() {
        var servico = new CriptografiaService("", SEGREDO_JWT);
        String cifrado = servico.cifrar("JBSWY3DPEHPK3PXP");
        assertTrue(cifrado.startsWith("v1:"));
        assertEquals("JBSWY3DPEHPK3PXP", servico.decifrar(cifrado));
    }

    @Test
    void textoCifradoNaoContemOClaroEEhAleatorioPorRegistro() {
        var servico = new CriptografiaService("", SEGREDO_JWT);
        String um = servico.cifrar("SEGREDO-TOTP");
        String dois = servico.cifrar("SEGREDO-TOTP");
        assertFalse(um.contains("SEGREDO-TOTP"));
        assertNotEquals(um, dois); // IV aleatório por registro
    }

    @Test
    void adulteracaoEhDetectadaPelaTagGcm() {
        var servico = new CriptografiaService("", SEGREDO_JWT);
        String cifrado = servico.cifrar("SEGREDO-TOTP");
        char ultimo = cifrado.charAt(cifrado.length() - 2);
        String adulterado = cifrado.substring(0, cifrado.length() - 2) + (ultimo == 'A' ? 'B' : 'A') + cifrado.charAt(cifrado.length() - 1);
        assertThrows(IllegalStateException.class, () -> servico.decifrar(adulterado));
    }

    @Test
    void chaveExplicitaDe32BytesEhUsada() {
        String chave = Base64.getEncoder().encodeToString(new byte[32]);
        var servico = new CriptografiaService(chave, SEGREDO_JWT);
        String cifrado = servico.cifrar("abc");
        assertEquals("abc", servico.decifrar(cifrado));
        // Outra chave não decifra.
        byte[] outraChave = new byte[32];
        java.util.Arrays.fill(outraChave, (byte) 7);
        var outra = new CriptografiaService(Base64.getEncoder().encodeToString(outraChave), SEGREDO_JWT);
        assertThrows(IllegalStateException.class, () -> outra.decifrar(cifrado));
    }

    @Test
    void chaveComTamanhoErradoFalhaNaSubida() {
        String curta = Base64.getEncoder().encodeToString(new byte[16]);
        assertThrows(IllegalStateException.class, () -> new CriptografiaService(curta, SEGREDO_JWT));
    }
}
