package br.com.euowender.empresa360.integracao;

import br.com.euowender.empresa360.dominio.Papel;
import br.com.euowender.empresa360.dominio.Usuario;
import br.com.euowender.empresa360.repositorio.UsuarioRepository;
import com.jayway.jsonpath.JsonPath;
import jakarta.servlet.Filter;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import java.time.LocalDateTime;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Base dos testes de integração: contexto Spring completo (H2 + Flyway),
 * MockMvc com a cadeia de segurança real e rollback transacional por teste.
 */
@SpringBootTest
@ActiveProfiles("test")
@Transactional
public abstract class BaseTest {

    protected static final String SENHA = "senha123";

    @Autowired protected WebApplicationContext contexto;
    @Autowired protected UsuarioRepository usuarios;
    @Autowired protected PasswordEncoder passwordEncoder;
    @Autowired protected br.com.euowender.empresa360.seguranca.TotpService totp;
    @Autowired protected br.com.euowender.empresa360.seguranca.CriptografiaService criptografia;
    @Autowired @Qualifier("springSecurityFilterChain") protected Filter springSecurityFilterChain;

    protected MockMvc mvc;
    protected String tokenAdmin;
    protected String tokenFinanceiro;
    protected String tokenVendedor;
    protected String tokenEstoque;

    @BeforeEach
    void prepararMvc() throws Exception {
        mvc = MockMvcBuilders.webAppContextSetup(contexto).addFilters(springSecurityFilterChain).build();
        criarUsuario("admin@test.local", Papel.ADMIN);
        criarUsuario("financeiro@test.local", Papel.FINANCEIRO);
        criarUsuario("vendedor@test.local", Papel.VENDEDOR);
        criarUsuario("estoque@test.local", Papel.ESTOQUE);
        tokenAdmin = login("admin@test.local");
        tokenFinanceiro = login("financeiro@test.local");
        tokenVendedor = login("vendedor@test.local");
        tokenEstoque = login("estoque@test.local");
    }

    protected Usuario criarUsuario(String email, Papel papel) {
        return usuarios.save(new Usuario("Usuário " + papel, email, passwordEncoder.encode(SENHA), papel, LocalDateTime.now()));
    }

    /** Login completo: e-mail/senha → desafio → (configurar + ativar 2FA) → JWT de acesso. */
    protected String login(String email) throws Exception {
        MvcResult resultado = mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"senha\":\"" + SENHA + "\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String corpo = resultado.getResponse().getContentAsString();
        String desafio = JsonPath.read(corpo, "$.desafioToken");
        Boolean requerConfigurar = JsonPath.read(corpo, "$.requerConfigurar2fa");
        if (Boolean.TRUE.equals(requerConfigurar)) {
            MvcResult config = mvc.perform(post("/api/auth/2fa/configurar")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"desafioToken\":\"" + desafio + "\"}"))
                    .andExpect(status().isOk()).andReturn();
            String secret = JsonPath.read(config.getResponse().getContentAsString(), "$.secret");
            MvcResult ativacao = mvc.perform(post("/api/auth/2fa/ativar")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"desafioToken\":\"" + desafio + "\",\"codigo\":\""
                                    + totp.gerarCodigoAtual(secret) + "\"}"))
                    .andExpect(status().isOk()).andReturn();
            return JsonPath.read(ativacao.getResponse().getContentAsString(), "$.token");
        }
        // 2FA já ativo: o código vem do secret guardado no banco (decifrado pelo serviço nos testes).
        Usuario usuario = usuarios.findByEmailIgnoreCase(email).orElseThrow();
        String secret = criptografia.decifrar(usuario.getTotpSecretEncrypted());
        MvcResult verificacao = mvc.perform(post("/api/auth/2fa/verificar")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"desafioToken\":\"" + desafio + "\",\"codigo\":\""
                                + totp.gerarCodigoAtual(secret) + "\"}"))
                .andExpect(status().isOk()).andReturn();
        return JsonPath.read(verificacao.getResponse().getContentAsString(), "$.token");
    }

    protected MockHttpServletRequestBuilder comToken(MockHttpServletRequestBuilder builder, String token) {
        return builder.header("Authorization", "Bearer " + token);
    }

    protected long criarCliente(String token, String documento) throws Exception {
        String corpo = "{\"nome\":\"Cliente Teste\",\"documento\":\"" + documento + "\",\"tipoPessoa\":\""
                + (documento.length() == 11 ? "FISICA" : "JURIDICA")
                + "\",\"email\":\"cliente@test.local\",\"telefone\":\"11999990000\"}";
        MvcResult r = mvc.perform(comToken(post("/api/clientes"), token)
                        .contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isCreated()).andReturn();
        return ((Number) JsonPath.read(r.getResponse().getContentAsString(), "$.id")).longValue();
    }

    protected long criarProduto(String token, String sku, String preco, int minimo) throws Exception {
        String corpo = "{\"sku\":\"" + sku + "\",\"nome\":\"Produto " + sku + "\",\"precoVenda\":" + preco
                + ",\"estoqueMinimo\":" + minimo + ",\"unidade\":\"UN\"}";
        MvcResult r = mvc.perform(comToken(post("/api/produtos"), token)
                        .contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isCreated()).andReturn();
        return ((Number) JsonPath.read(r.getResponse().getContentAsString(), "$.id")).longValue();
    }

    protected void entradaEstoque(String token, long produtoId, int quantidade, String custo) throws Exception {
        String corpo = "{\"tipo\":\"ENTRADA\",\"quantidade\":" + quantidade + ",\"custoUnitario\":" + custo + ",\"motivo\":\"carga inicial\"}";
        mvc.perform(comToken(post("/api/produtos/" + produtoId + "/movimentacoes"), token)
                        .contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isCreated());
    }

    protected long criarPedido(String token, long clienteId, long produtoId, int quantidade, String desconto) throws Exception {
        String corpo = "{\"clienteId\":" + clienteId + ",\"itens\":[{\"produtoId\":" + produtoId
                + ",\"quantidade\":" + quantidade + "}],\"descontoPercentual\":" + desconto + "}";
        MvcResult r = mvc.perform(comToken(post("/api/pedidos"), token)
                        .contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isCreated()).andReturn();
        return ((Number) JsonPath.read(r.getResponse().getContentAsString(), "$.id")).longValue();
    }
}
