package br.com.euowender.empresa360.integracao;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class ClienteControllerTest extends BaseTest {

    private String corpoCliente(String documento, String tipo) {
        return "{\"nome\":\"Cliente Teste\",\"documento\":\"" + documento + "\",\"tipoPessoa\":\"" + tipo
                + "\",\"email\":\"c@test.local\",\"telefone\":\"11999990000\","
                + "\"endereco\":{\"logradouro\":\"Rua A\",\"numero\":\"10\",\"bairro\":\"Centro\",\"cidade\":\"São Paulo\",\"uf\":\"SP\",\"cep\":\"01001-000\"}}";
    }

    @Test
    void criaClienteFisicaEGuardaDocumentoLimpo() throws Exception {
        mvc.perform(comToken(post("/api/clientes"), tokenVendedor)
                        .contentType(MediaType.APPLICATION_JSON).content(corpoCliente("529.982.247-25", "FISICA")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.documento").value("52998224725"))
                .andExpect(jsonPath("$.ativo").value(true))
                .andExpect(jsonPath("$.endereco.cidade").value("São Paulo"));
    }

    @Test
    void criaClienteJuridica() throws Exception {
        mvc.perform(comToken(post("/api/clientes"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON).content(corpoCliente("11222333000181", "JURIDICA")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tipoPessoa").value("JURIDICA"));
    }

    @Test
    void documentoComDigitoErradoRetorna400ComCampos() throws Exception {
        mvc.perform(comToken(post("/api/clientes"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON).content(corpoCliente("52998224724", "FISICA")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.campos[0].campo").value("documento"));
    }

    @Test
    void tipoPessoaIncompativelComDocumentoRetorna422() throws Exception {
        mvc.perform(comToken(post("/api/clientes"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON).content(corpoCliente("11222333000181", "FISICA")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.detail").value(org.hamcrest.Matchers.containsString("CPF")));
    }

    @Test
    void documentoDuplicadoRetorna409() throws Exception {
        criarCliente(tokenAdmin, "52998224725");
        mvc.perform(comToken(post("/api/clientes"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON).content(corpoCliente("52998224725", "FISICA")))
                .andExpect(status().isConflict());
    }

    @Test
    void buscaPorNomeEDocumento() throws Exception {
        criarCliente(tokenAdmin, "52998224725");
        criarCliente(tokenAdmin, "11144477735");
        mvc.perform(comToken(get("/api/clientes?busca=Cliente"), tokenAdmin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));
        mvc.perform(comToken(get("/api/clientes?busca=11144477735"), tokenAdmin))
                .andExpect(jsonPath("$.totalElements").value(1));
        mvc.perform(comToken(get("/api/clientes?busca=inexistente"), tokenAdmin))
                .andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    void paginacaoRespeitaPageESize() throws Exception {
        criarCliente(tokenAdmin, "52998224725");
        criarCliente(tokenAdmin, "11144477735");
        criarCliente(tokenAdmin, "39053344705");
        mvc.perform(comToken(get("/api/clientes?page=0&size=2&sort=nome,asc"), tokenAdmin))
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.number").value(0))
                .andExpect(jsonPath("$.size").value(2));
    }

    @Test
    void atualizaCliente() throws Exception {
        long id = criarCliente(tokenAdmin, "52998224725");
        mvc.perform(comToken(put("/api/clientes/" + id), tokenVendedor)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Nome Novo\",\"documento\":\"52998224725\",\"tipoPessoa\":\"FISICA\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nome").value("Nome Novo"));
    }

    @Test
    void deleteFazSoftDelete() throws Exception {
        long id = criarCliente(tokenAdmin, "52998224725");
        mvc.perform(comToken(delete("/api/clientes/" + id), tokenAdmin))
                .andExpect(status().isNoContent());
        mvc.perform(comToken(get("/api/clientes/" + id), tokenAdmin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ativo").value(false));
    }

    @Test
    void clienteInexistenteRetorna404() throws Exception {
        mvc.perform(comToken(get("/api/clientes/99999"), tokenAdmin))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.title").value("Recurso não encontrado"));
    }

    @Test
    void nomeVazioRetorna400() throws Exception {
        mvc.perform(comToken(post("/api/clientes"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"\",\"documento\":\"52998224725\",\"tipoPessoa\":\"FISICA\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos[0].campo").value("nome"));
    }

    @Test
    void fornecedorCrudBasico() throws Exception {
        mvc.perform(comToken(post("/api/fornecedores"), tokenEstoque)
                        .contentType(MediaType.APPLICATION_JSON).content(corpoCliente("11222333000181", "JURIDICA")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber());
        mvc.perform(comToken(get("/api/fornecedores"), tokenVendedor))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1));
    }
}
