package br.com.euowender.empresa360.integracao;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class CompraFinanceiroTest extends BaseTest {

    private long criarFornecedor() throws Exception {
        MvcResult r = mvc.perform(comToken(post("/api/fornecedores"), tokenEstoque)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Fornecedor Teste\",\"documento\":\"11222333000181\",\"tipoPessoa\":\"JURIDICA\"}"))
                .andExpect(status().isCreated()).andReturn();
        return ((Number) JsonPath.read(r.getResponse().getContentAsString(), "$.id")).longValue();
    }

    private long criarCompra(long fornecedorId, long produtoId, int qtd, String custo) throws Exception {
        MvcResult r = mvc.perform(comToken(post("/api/compras"), tokenEstoque)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fornecedorId\":" + fornecedorId + ",\"itens\":[{\"produtoId\":" + produtoId
                                + ",\"quantidade\":" + qtd + ",\"custoUnitario\":" + custo + "}]}"))
                .andExpect(status().isCreated()).andReturn();
        return ((Number) JsonPath.read(r.getResponse().getContentAsString(), "$.id")).longValue();
    }

    @Test
    void fluxoDeCompraRecebeEstoqueEGeraPagar() throws Exception {
        long fornecedorId = criarFornecedor();
        long produtoId = criarProduto(tokenAdmin, "PC-1", "100.00", 0);
        long compraId = criarCompra(fornecedorId, produtoId, 10, "30.00");
        mvc.perform(comToken(get("/api/compras/" + compraId), tokenAdmin))
                .andExpect(jsonPath("$.total").value(300.00))
                .andExpect(jsonPath("$.status").value("RASCUNHO"))
                .andExpect(jsonPath("$.numero").value(org.hamcrest.Matchers.containsString("PC-")));
        mvc.perform(comToken(post("/api/compras/" + compraId + "/receber"), tokenEstoque)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"parcelas\":1,\"primeiroVencimento\":\"" + LocalDate.now() + "\"}"))
                .andExpect(status().isConflict());
        mvc.perform(comToken(post("/api/compras/" + compraId + "/enviar"), tokenEstoque))
                .andExpect(jsonPath("$.status").value("ENVIADA"));
        mvc.perform(comToken(post("/api/compras/" + compraId + "/receber"), tokenEstoque)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"parcelas\":3,\"primeiroVencimento\":\"" + LocalDate.now().plusDays(15) + "\"}"))
                .andExpect(jsonPath("$.status").value("RECEBIDA"));
        mvc.perform(comToken(get("/api/produtos/" + produtoId), tokenAdmin))
                .andExpect(jsonPath("$.estoqueAtual").value(10))
                .andExpect(jsonPath("$.custoMedio").value(30.0));
        mvc.perform(comToken(get("/api/financeiro/pagar"), tokenFinanceiro))
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.content[0].valor").value(100.00))
                .andExpect(jsonPath("$.content[0].origemTipo").value("COMPRA"));
    }

    @Test
    void receberCompraRecalculaCustoMedioComEstoqueExistente() throws Exception {
        long fornecedorId = criarFornecedor();
        long produtoId = criarProduto(tokenAdmin, "PC-2", "100.00", 0);
        entradaEstoque(tokenEstoque, produtoId, 10, "10.00");
        long compraId = criarCompra(fornecedorId, produtoId, 10, "20.00");
        mvc.perform(comToken(post("/api/compras/" + compraId + "/enviar"), tokenEstoque)).andExpect(status().isOk());
        mvc.perform(comToken(post("/api/compras/" + compraId + "/receber"), tokenEstoque)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"parcelas\":1,\"primeiroVencimento\":\"" + LocalDate.now().plusDays(30) + "\"}"))
                .andExpect(status().isOk());
        mvc.perform(comToken(get("/api/produtos/" + produtoId), tokenAdmin))
                .andExpect(jsonPath("$.estoqueAtual").value(20))
                .andExpect(jsonPath("$.custoMedio").value(15.0));
    }

    @Test
    void cancelarCompraRecebidaRetorna409() throws Exception {
        long fornecedorId = criarFornecedor();
        long produtoId = criarProduto(tokenAdmin, "PC-3", "100.00", 0);
        long compraId = criarCompra(fornecedorId, produtoId, 1, "10.00");
        mvc.perform(comToken(post("/api/compras/" + compraId + "/enviar"), tokenEstoque)).andExpect(status().isOk());
        mvc.perform(comToken(post("/api/compras/" + compraId + "/receber"), tokenEstoque)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"parcelas\":1,\"primeiroVencimento\":\"" + LocalDate.now() + "\"}"))
                .andExpect(status().isOk());
        mvc.perform(comToken(post("/api/compras/" + compraId + "/cancelar"), tokenEstoque))
                .andExpect(status().isConflict());
    }

    @Test
    void lancamentoManualEBaixa() throws Exception {
        MvcResult r = mvc.perform(comToken(post("/api/financeiro/pagar"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"descricao\":\"Energia\",\"valor\":350.50,\"vencimento\":\"" + LocalDate.now().plusDays(5) + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("ABERTA"))
                .andExpect(jsonPath("$.origemTipo").value("MANUAL"))
                .andReturn();
        long contaId = ((Number) JsonPath.read(r.getResponse().getContentAsString(), "$.id")).longValue();
        mvc.perform(comToken(post("/api/financeiro/pagar/" + contaId + "/baixar"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"pagoEm\":\"" + LocalDate.now() + "\",\"formaPagamento\":\"BOLETO\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PAGA"))
                .andExpect(jsonPath("$.formaPagamento").value("BOLETO"));
        mvc.perform(comToken(post("/api/financeiro/pagar/" + contaId + "/baixar"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"pagoEm\":\"" + LocalDate.now() + "\",\"formaPagamento\":\"BOLETO\"}"))
                .andExpect(status().isConflict());
    }

    @Test
    void filtrosDeStatusVencidaEAberta() throws Exception {
        mvc.perform(comToken(post("/api/financeiro/receber"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"descricao\":\"Vencida\",\"valor\":100.00,\"vencimento\":\"" + LocalDate.now().minusDays(3) + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("VENCIDA"))
                .andExpect(jsonPath("$.diasAtraso").value(3));
        mvc.perform(comToken(post("/api/financeiro/receber"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"descricao\":\"A vencer\",\"valor\":200.00,\"vencimento\":\"" + LocalDate.now().plusDays(3) + "\"}"))
                .andExpect(status().isCreated());
        mvc.perform(comToken(get("/api/financeiro/receber?status=VENCIDA"), tokenFinanceiro))
                .andExpect(jsonPath("$.totalElements").value(1));
        mvc.perform(comToken(get("/api/financeiro/receber?status=ABERTA"), tokenFinanceiro))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void inadimplenciaListaVencidasComTotal() throws Exception {
        mvc.perform(comToken(post("/api/financeiro/receber"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"descricao\":\"Atrasada 1\",\"valor\":150.00,\"vencimento\":\"" + LocalDate.now().minusDays(10) + "\"}"))
                .andExpect(status().isCreated());
        mvc.perform(comToken(post("/api/financeiro/receber"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"descricao\":\"Atrasada 2\",\"valor\":50.00,\"vencimento\":\"" + LocalDate.now().minusDays(2) + "\"}"))
                .andExpect(status().isCreated());
        mvc.perform(comToken(post("/api/financeiro/receber"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"descricao\":\"Em dia\",\"valor\":999.00,\"vencimento\":\"" + LocalDate.now().plusDays(2) + "\"}"))
                .andExpect(status().isCreated());
        mvc.perform(comToken(get("/api/financeiro/inadimplencia"), tokenFinanceiro))
                .andExpect(jsonPath("$.quantidade").value(2))
                .andExpect(jsonPath("$.total").value(200.00))
                .andExpect(jsonPath("$.contas[0].descricao").value("Atrasada 1"))
                .andExpect(jsonPath("$.contas[0].diasAtraso").value(10));
    }

    @Test
    void fluxoDeCaixaRealizadoEPrevisto() throws Exception {
        // Realizado: receber pago hoje + pagar pago hoje
        MvcResult r1 = mvc.perform(comToken(post("/api/financeiro/receber"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"descricao\":\"Recebido\",\"valor\":500.00,\"vencimento\":\"" + LocalDate.now() + "\"}"))
                .andExpect(status().isCreated()).andReturn();
        long id1 = ((Number) JsonPath.read(r1.getResponse().getContentAsString(), "$.id")).longValue();
        mvc.perform(comToken(post("/api/financeiro/receber/" + id1 + "/baixar"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"pagoEm\":\"" + LocalDate.now() + "\",\"formaPagamento\":\"PIX\"}"))
                .andExpect(status().isOk());
        // Previsto: conta aberta no mês que vem
        mvc.perform(comToken(post("/api/financeiro/pagar"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"descricao\":\"Aluguel futuro\",\"valor\":200.00,\"vencimento\":\"" + LocalDate.now().plusMonths(1) + "\"}"))
                .andExpect(status().isCreated());
        mvc.perform(comToken(get("/api/financeiro/fluxo-caixa"), tokenFinanceiro))
                .andExpect(jsonPath("$.realizado[0].entradas").value(500.00))
                .andExpect(jsonPath("$.realizado[0].saldo").value(500.00))
                .andExpect(jsonPath("$.previsto[0].saidas").value(200.00))
                .andExpect(jsonPath("$.previsto[0].saldo").value(-200.00));
    }

    @Test
    void valorNegativoRetorna400() throws Exception {
        mvc.perform(comToken(post("/api/financeiro/receber"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"descricao\":\"X\",\"valor\":-10,\"vencimento\":\"" + LocalDate.now() + "\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void baixarContaInexistenteRetorna404() throws Exception {
        mvc.perform(comToken(post("/api/financeiro/receber/99999/baixar"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"pagoEm\":\"" + LocalDate.now() + "\",\"formaPagamento\":\"PIX\"}"))
                .andExpect(status().isNotFound());
    }
}
