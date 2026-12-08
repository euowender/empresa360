package br.com.euowender.empresa360.integracao;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.MediaType;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class AuthSegurancaTest extends BaseTest {

    @Test
    void loginComCredenciaisValidasEmiteDesafio2faSemTokenDeAcesso() throws Exception {
        // O BaseTest já ativou o 2FA do admin no setup: o login pede o código.
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"admin@test.local\",\"senha\":\"" + SENHA + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.requer2fa").value(true))
                .andExpect(jsonPath("$.desafioToken").isNotEmpty())
                .andExpect(jsonPath("$.usuario.email").value("admin@test.local"))
                .andExpect(jsonPath("$.usuario.papel").value("ADMIN"));
    }

    @Test
    void loginComSenhaErradaRetorna401ProblemDetail() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"admin@test.local\",\"senha\":\"errada\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    void loginComEmailInexistenteRetorna401() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"ninguem@test.local\",\"senha\":\"" + SENHA + "\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void loginComEmailInvalidoRetorna400ComCampos() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"nao-e-email\",\"senha\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos").isArray());
    }

    @Test
    void euRetornaUsuarioAutenticado() throws Exception {
        mvc.perform(comToken(get("/api/auth/eu"), tokenVendedor))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("vendedor@test.local"))
                .andExpect(jsonPath("$.papel").value("VENDEDOR"));
    }

    @Test
    void tokenInvalidoRetorna401() throws Exception {
        mvc.perform(get("/api/clientes").header("Authorization", "Bearer token-invalido"))
                .andExpect(status().isUnauthorized());
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api/clientes", "/api/fornecedores", "/api/produtos", "/api/pedidos",
            "/api/compras", "/api/financeiro/receber", "/api/dashboard/resumo", "/api/usuarios",
            "/api/auditoria", "/api/estoque/alertas", "/api/relatorios/top-produtos", "/api/auth/eu"})
    void semTokenRetorna401(String caminho) throws Exception {
        mvc.perform(get(caminho)).andExpect(status().isUnauthorized());
    }

    @Test
    void vendedorNaoCriaFornecedor() throws Exception {
        mvc.perform(comToken(post("/api/fornecedores"), tokenVendedor)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"F\",\"documento\":\"11222333000181\",\"tipoPessoa\":\"JURIDICA\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void estoqueNaoCriaCliente() throws Exception {
        mvc.perform(comToken(post("/api/clientes"), tokenEstoque)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"C\",\"documento\":\"52998224725\",\"tipoPessoa\":\"FISICA\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void financeiroNaoCriaPedido() throws Exception {
        mvc.perform(comToken(post("/api/pedidos"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clienteId\":1,\"itens\":[{\"produtoId\":1,\"quantidade\":1}]}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void vendedorNaoAcessaFinanceiro() throws Exception {
        mvc.perform(comToken(get("/api/financeiro/receber"), tokenVendedor))
                .andExpect(status().isForbidden());
        mvc.perform(comToken(get("/api/financeiro/fluxo-caixa"), tokenEstoque))
                .andExpect(status().isForbidden());
    }

    @Test
    void financeiroNaoMovimentaEstoque() throws Exception {
        long produtoId = criarProduto(tokenAdmin, "SEG-1", "10.00", 0);
        mvc.perform(comToken(post("/api/produtos/" + produtoId + "/movimentacoes"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipo\":\"ENTRADA\",\"quantidade\":1,\"custoUnitario\":5.00}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void apenasAdminAcessaUsuariosEAuditoria() throws Exception {
        mvc.perform(comToken(get("/api/usuarios"), tokenVendedor)).andExpect(status().isForbidden());
        mvc.perform(comToken(get("/api/usuarios"), tokenAdmin)).andExpect(status().isOk());
        mvc.perform(comToken(get("/api/auditoria"), tokenFinanceiro)).andExpect(status().isForbidden());
        mvc.perform(comToken(get("/api/auditoria"), tokenAdmin)).andExpect(status().isOk());
    }

    @Test
    void vendedorNaoCriaProdutoMasEstoqueCria() throws Exception {
        String corpo = "{\"sku\":\"SEG-2\",\"nome\":\"P\",\"precoVenda\":10.00}";
        mvc.perform(comToken(post("/api/produtos"), tokenVendedor)
                        .contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isForbidden());
        mvc.perform(comToken(post("/api/produtos"), tokenEstoque)
                        .contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isCreated());
    }

    @Test
    void todosOsPapeisLeemClientesEProdutos() throws Exception {
        for (String token : new String[]{tokenAdmin, tokenFinanceiro, tokenVendedor, tokenEstoque}) {
            mvc.perform(comToken(get("/api/clientes"), token)).andExpect(status().isOk());
            mvc.perform(comToken(get("/api/produtos"), token)).andExpect(status().isOk());
            mvc.perform(comToken(get("/api/dashboard/resumo"), token)).andExpect(status().isOk());
        }
    }

    @Test
    void usuarioDesativadoNaoFazLogin() throws Exception {
        var usuario = criarUsuario("inativo@test.local", br.com.euowender.empresa360.dominio.Papel.VENDEDOR);
        mvc.perform(comToken(patch("/api/usuarios/" + usuario.getId() + "/ativo"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"ativo\":false}"))
                .andExpect(status().isOk());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"inativo@test.local\",\"senha\":\"" + SENHA + "\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void swaggerUiEstaAcessivel() throws Exception {
        mvc.perform(get("/v3/api-docs")).andExpect(status().isOk());
    }
}
