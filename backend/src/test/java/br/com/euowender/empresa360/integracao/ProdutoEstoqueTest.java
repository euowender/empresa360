package br.com.euowender.empresa360.integracao;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class ProdutoEstoqueTest extends BaseTest {

    @Test
    void criaProdutoComEstoqueZerado() throws Exception {
        long id = criarProduto(tokenEstoque, "P-1", "49.90", 5);
        mvc.perform(comToken(get("/api/produtos/" + id), tokenVendedor))
                .andExpect(jsonPath("$.estoqueAtual").value(0))
                .andExpect(jsonPath("$.custoMedio").value(0))
                .andExpect(jsonPath("$.precoVenda").value(49.90));
    }

    @Test
    void skuDuplicadoRetorna409() throws Exception {
        criarProduto(tokenAdmin, "P-DUP", "10.00", 0);
        mvc.perform(comToken(post("/api/produtos"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sku\":\"p-dup\",\"nome\":\"Outro\",\"precoVenda\":5.00}"))
                .andExpect(status().isConflict());
    }

    @Test
    void precoNegativoRetorna400() throws Exception {
        mvc.perform(comToken(post("/api/produtos"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sku\":\"P-NEG\",\"nome\":\"X\",\"precoVenda\":-1}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void entradaRecalculaCustoMedioPonderado() throws Exception {
        long id = criarProduto(tokenAdmin, "P-CM", "100.00", 0);
        entradaEstoque(tokenEstoque, id, 10, "10.00");
        entradaEstoque(tokenEstoque, id, 10, "20.00");
        mvc.perform(comToken(get("/api/produtos/" + id), tokenAdmin))
                .andExpect(jsonPath("$.estoqueAtual").value(20))
                .andExpect(jsonPath("$.custoMedio").value(15.0));
    }

    @Test
    void entradaSemCustoRetorna422() throws Exception {
        long id = criarProduto(tokenAdmin, "P-SC", "100.00", 0);
        mvc.perform(comToken(post("/api/produtos/" + id + "/movimentacoes"), tokenEstoque)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipo\":\"ENTRADA\",\"quantidade\":5}"))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void saidaSemSaldoRetorna409() throws Exception {
        long id = criarProduto(tokenAdmin, "P-SS", "100.00", 0);
        entradaEstoque(tokenEstoque, id, 3, "10.00");
        mvc.perform(comToken(post("/api/produtos/" + id + "/movimentacoes"), tokenEstoque)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipo\":\"SAIDA\",\"quantidade\":4,\"motivo\":\"venda avulsa\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(containsString("Estoque insuficiente")));
        mvc.perform(comToken(get("/api/produtos/" + id), tokenAdmin))
                .andExpect(jsonPath("$.estoqueAtual").value(3));
    }

    @Test
    void ajusteDefineSaldoAbsoluto() throws Exception {
        long id = criarProduto(tokenAdmin, "P-AJ", "100.00", 0);
        entradaEstoque(tokenEstoque, id, 10, "10.00");
        mvc.perform(comToken(post("/api/produtos/" + id + "/movimentacoes"), tokenEstoque)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipo\":\"AJUSTE\",\"quantidade\":7,\"motivo\":\"inventário\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.quantidade").value(-3))
                .andExpect(jsonPath("$.saldoApos").value(7));
    }

    @Test
    void movimentacoesVemDaMaisRecenteParaAMaisAntiga() throws Exception {
        long id = criarProduto(tokenAdmin, "P-MOV", "100.00", 0);
        entradaEstoque(tokenEstoque, id, 10, "10.00");
        mvc.perform(comToken(post("/api/produtos/" + id + "/movimentacoes"), tokenEstoque)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipo\":\"SAIDA\",\"quantidade\":2,\"motivo\":\"saída\"}"))
                .andExpect(status().isCreated());
        mvc.perform(comToken(get("/api/produtos/" + id + "/movimentacoes"), tokenAdmin))
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.content[0].tipo").value("SAIDA"))
                .andExpect(jsonPath("$.content[1].tipo").value("ENTRADA"));
    }

    @Test
    void alertasListaProdutosAbaixoDoMinimo() throws Exception {
        long abaixo = criarProduto(tokenAdmin, "P-AL1", "10.00", 5);
        long acima = criarProduto(tokenAdmin, "P-AL2", "10.00", 5);
        entradaEstoque(tokenEstoque, abaixo, 5, "5.00");
        entradaEstoque(tokenEstoque, acima, 6, "5.00");
        mvc.perform(comToken(get("/api/estoque/alertas"), tokenAdmin))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(abaixo));
        mvc.perform(comToken(get("/api/produtos?abaixoMinimo=true"), tokenAdmin))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void produtoInexistenteRetorna404() throws Exception {
        mvc.perform(comToken(get("/api/produtos/99999"), tokenAdmin)).andExpect(status().isNotFound());
        mvc.perform(comToken(post("/api/produtos/99999/movimentacoes"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipo\":\"ENTRADA\",\"quantidade\":1,\"custoUnitario\":1.00}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void deleteInativaProdutoEMovimentacaoEhRecusada() throws Exception {
        long id = criarProduto(tokenAdmin, "P-IN", "10.00", 0);
        mvc.perform(comToken(delete("/api/produtos/" + id), tokenEstoque)).andExpect(status().isNoContent());
        mvc.perform(comToken(post("/api/produtos/" + id + "/movimentacoes"), tokenEstoque)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipo\":\"ENTRADA\",\"quantidade\":1,\"custoUnitario\":1.00}"))
                .andExpect(status().isUnprocessableEntity());
    }
}
