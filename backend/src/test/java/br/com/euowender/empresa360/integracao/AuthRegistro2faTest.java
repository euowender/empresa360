package br.com.euowender.empresa360.integracao;

import br.com.euowender.empresa360.dominio.Usuario;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class AuthRegistro2faTest extends BaseTest {

    @Autowired
    private br.com.euowender.empresa360.seguranca.JwtService jwtService;

    private MvcResult registrar(String nome, String email, String senha) throws Exception {
        return mvc.perform(post("/api/auth/registro").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"" + nome + "\",\"email\":\"" + email + "\",\"senha\":\"" + senha + "\"}"))
                .andReturn();
    }

    private String configurarEObterSecret(String desafio) throws Exception {
        MvcResult r = mvc.perform(post("/api/auth/2fa/configurar").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"desafioToken\":\"" + desafio + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.otpauthUrl").value(org.hamcrest.Matchers.startsWith("otpauth://totp/Empresa360")))
                .andReturn();
        return JsonPath.read(r.getResponse().getContentAsString(), "$.secret");
    }

    @Test
    void registroCriaContaAdminEPedeConfiguracao2fa() throws Exception {
        MvcResult r = registrar("Maria Nova", "maria.nova@test.local", "senha-forte-1");
        assertEquals(201, r.getResponse().getStatus());
        String corpo = r.getResponse().getContentAsString();
        assertEquals("ADMIN", JsonPath.read(corpo, "$.usuario.papel"));
        assertEquals(Boolean.TRUE, JsonPath.read(corpo, "$.requerConfigurar2fa"));
        assertNotNull(JsonPath.read(corpo, "$.desafioToken"));
        assertFalse(corpo.contains("senha-forte-1"));
        Usuario salvo = usuarios.findByEmailIgnoreCase("maria.nova@test.local").orElseThrow();
        assertTrue(salvo.getSenhaHash().startsWith("$2")); // BCrypt, nunca em claro
        assertTrue(passwordEncoder.matches("senha-forte-1", salvo.getSenhaHash()));
        assertFalse(salvo.isTotpEnabled());
    }

    @Test
    void registroComEmailDuplicadoRetorna409() throws Exception {
        registrar("Um", "dup@test.local", "senha-forte-1");
        mvc.perform(post("/api/auth/registro").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Dois\",\"email\":\"dup@test.local\",\"senha\":\"outra-senha-1\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));
    }

    @Test
    void registroComSenhaCurtaOuEmailInvalidoRetorna400() throws Exception {
        mvc.perform(post("/api/auth/registro").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Fraca\",\"email\":\"fraca@test.local\",\"senha\":\"123\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos").isArray());
        mvc.perform(post("/api/auth/registro").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"X\",\"email\":\"nao-e-email\",\"senha\":\"senha-forte-1\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void fluxoCompletoRegistroConfigurarAtivarEEntrar() throws Exception {
        String desafio = JsonPath.read(registrar("Fluxo", "fluxo@test.local", "senha-forte-1")
                .getResponse().getContentAsString(), "$.desafioToken");
        String secret = configurarEObterSecret(desafio);

        // Secret gravado cifrado: o banco não contém o valor em claro.
        Usuario salvo = usuarios.findByEmailIgnoreCase("fluxo@test.local").orElseThrow();
        assertNotNull(salvo.getTotpSecretEncrypted());
        assertFalse(salvo.getTotpSecretEncrypted().contains(secret));
        assertEquals(secret, criptografia.decifrar(salvo.getTotpSecretEncrypted()));
        assertFalse(salvo.isTotpEnabled());

        // Código errado não ativa.
        String certo = totp.gerarCodigoAtual(secret);
        String errado = certo.equals("000000") ? "000001" : "000000";
        mvc.perform(post("/api/auth/2fa/ativar").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"desafioToken\":\"" + desafio + "\",\"codigo\":\"" + errado + "\"}"))
                .andExpect(status().isUnauthorized());

        // Código certo ativa e entrega o JWT de acesso.
        MvcResult ativacao = mvc.perform(post("/api/auth/2fa/ativar").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"desafioToken\":\"" + desafio + "\",\"codigo\":\"" + certo + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn();
        String token = JsonPath.read(ativacao.getResponse().getContentAsString(), "$.token");
        mvc.perform(comToken(get("/api/auth/eu"), token)).andExpect(status().isOk());
        assertTrue(usuarios.findByEmailIgnoreCase("fluxo@test.local").orElseThrow().isTotpEnabled());
    }

    @Test
    void loginCom2faAtivoExigeCodigoECodigoCertoEntra() throws Exception {
        String token = login("admin@test.local"); // BaseTest já ativou o 2FA
        assertNotNull(token);

        MvcResult login = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"admin@test.local\",\"senha\":\"" + SENHA + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.requer2fa").value(true))
                .andReturn();
        String desafio = JsonPath.read(login.getResponse().getContentAsString(), "$.desafioToken");

        Usuario admin = usuarios.findByEmailIgnoreCase("admin@test.local").orElseThrow();
        String secret = criptografia.decifrar(admin.getTotpSecretEncrypted());
        String certo = totp.gerarCodigoAtual(secret);
        String errado = certo.equals("000000") ? "000001" : "000000";

        mvc.perform(post("/api/auth/2fa/verificar").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"desafioToken\":\"" + desafio + "\",\"codigo\":\"" + errado + "\"}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/2fa/verificar").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"desafioToken\":\"" + desafio + "\",\"codigo\":\"" + certo + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty());
    }

    @Test
    void desafio2faNaoServeComoTokenDeAcesso() throws Exception {
        MvcResult login = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"admin@test.local\",\"senha\":\"" + SENHA + "\"}"))
                .andExpect(status().isOk()).andReturn();
        String desafio = JsonPath.read(login.getResponse().getContentAsString(), "$.desafioToken");
        mvc.perform(comToken(get("/api/auth/eu"), desafio)).andExpect(status().isUnauthorized());
        mvc.perform(comToken(get("/api/clientes"), desafio)).andExpect(status().isUnauthorized());
    }

    @Test
    void desafioExpiradoOuInvalidoRetorna401() throws Exception {
        Usuario admin = usuarios.findByEmailIgnoreCase("admin@test.local").orElseThrow();
        String expirado = jwtService.gerarDesafio2fa(admin,
                java.time.Instant.now().minusSeconds(3600), 300);
        mvc.perform(post("/api/auth/2fa/verificar").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"desafioToken\":\"" + expirado + "\",\"codigo\":\"123456\"}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/2fa/verificar").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"desafioToken\":\"token-lixo\",\"codigo\":\"123456\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void cincoCodigosErradosBloqueiamODesafio() throws Exception {
        MvcResult login = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"admin@test.local\",\"senha\":\"" + SENHA + "\"}"))
                .andExpect(status().isOk()).andReturn();
        String desafio = JsonPath.read(login.getResponse().getContentAsString(), "$.desafioToken");
        Usuario admin = usuarios.findByEmailIgnoreCase("admin@test.local").orElseThrow();
        String certo = totp.gerarCodigoAtual(criptografia.decifrar(admin.getTotpSecretEncrypted()));
        String errado = certo.equals("000000") ? "000001" : "000000";
        for (int i = 0; i < 5; i++) {
            mvc.perform(post("/api/auth/2fa/verificar").contentType(MediaType.APPLICATION_JSON)
                            .content("{\"desafioToken\":\"" + desafio + "\",\"codigo\":\"" + errado + "\"}"))
                    .andExpect(status().isUnauthorized());
        }
        // Mesmo o código certo é recusado: é preciso fazer login de novo.
        mvc.perform(post("/api/auth/2fa/verificar").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"desafioToken\":\"" + desafio + "\",\"codigo\":\"" + certo + "\"}"))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    void usuarioDoSeedCaiNaConfiguracaoDo2faNoPrimeiroLogin() throws Exception {
        criarUsuario("seed@test.local", br.com.euowender.empresa360.dominio.Papel.VENDEDOR);
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"seed@test.local\",\"senha\":\"" + SENHA + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.requerConfigurar2fa").value(true))
                .andExpect(jsonPath("$.requer2fa").value(false))
                .andExpect(jsonPath("$.token").value(org.hamcrest.Matchers.nullValue()));
    }
}
