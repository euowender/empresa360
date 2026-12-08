package br.com.euowender.empresa360.integracao;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.time.LocalDate;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class RelatorioAuditoriaTest extends BaseTest {

    /** Monta cenário: 2 clientes, 2 produtos, pedidos confirmados/faturados no mês atual. */
    private void montarCenario() throws Exception {
        long cliente1 = criarCliente(tokenAdmin, "52998224725");
        long cliente2 = criarCliente(tokenAdmin, "11144477735");
        long produto1 = criarProduto(tokenAdmin, "RP-1", "100.00", 5);
        long produto2 = criarProduto(tokenAdmin, "RP-2", "50.00", 1);
        entradaEstoque(tokenEstoque, produto1, 20, "40.00");
        entradaEstoque(tokenEstoque, produto2, 3, "20.00");
        long p1 = criarPedido(tokenAdmin, cliente1, produto1, 3, "0");
        mvc.perform(comToken(post("/api/pedidos/" + p1 + "/confirmar"), tokenAdmin)).andExpect(status().isOk());
        mvc.perform(comToken(post("/api/pedidos/" + p1 + "/faturar"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"parcelas\":1,\"primeiroVencimento\":\"" + LocalDate.now().plusDays(30) + "\"}"))
                .andExpect(status().isOk());
        long p2 = criarPedido(tokenAdmin, cliente2, produto2, 2, "0");
        mvc.perform(comToken(post("/api/pedidos/" + p2 + "/confirmar"), tokenAdmin)).andExpect(status().isOk());
        // rascunho não conta como venda
        criarPedido(tokenAdmin, cliente1, produto1, 1, "0");
    }

    @Test
    void dashboardResumeOMes() throws Exception {
        montarCenario();
        mvc.perform(comToken(get("/api/dashboard/resumo"), tokenAdmin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.vendasMes").value(400.00))
                .andExpect(jsonPath("$.pedidosMes").value(2))
                .andExpect(jsonPath("$.ticketMedio").value(200.00))
                .andExpect(jsonPath("$.contasReceberAbertas").value(300.00))
                .andExpect(jsonPath("$.contasPagarAbertas").value(0))
                .andExpect(jsonPath("$.produtosAbaixoMinimo").value(1))
                .andExpect(jsonPath("$.totalClientes").value(2))
                .andExpect(jsonPath("$.totalProdutos").value(2));
    }

    @Test
    void vendasPorPeriodoAgrupaPorMesEPorDia() throws Exception {
        montarCenario();
        String mesAtual = LocalDate.now().toString().substring(0, 7);
        mvc.perform(comToken(get("/api/relatorios/vendas-por-periodo?agrupar=MES"), tokenAdmin))
                .andExpect(jsonPath("$[0].periodo").value(mesAtual))
                .andExpect(jsonPath("$[0].totalVendas").value(400.00))
                .andExpect(jsonPath("$[0].quantidadePedidos").value(2));
        mvc.perform(comToken(get("/api/relatorios/vendas-por-periodo?agrupar=DIA"), tokenAdmin))
                .andExpect(jsonPath("$[0].periodo").value(LocalDate.now().toString()))
                .andExpect(jsonPath("$[0].totalVendas").value(400.00));
    }

    @Test
    void topProdutosOrdenaPorQuantidade() throws Exception {
        montarCenario();
        mvc.perform(comToken(get("/api/relatorios/top-produtos?limite=10"), tokenAdmin))
                .andExpect(jsonPath("$[0].nome").value("Produto RP-1"))
                .andExpect(jsonPath("$[0].quantidadeVendida").value(3))
                .andExpect(jsonPath("$[0].receita").value(300.00))
                .andExpect(jsonPath("$[1].quantidadeVendida").value(2));
    }

    @Test
    void topClientesOrdenaPorTotalComprado() throws Exception {
        montarCenario();
        mvc.perform(comToken(get("/api/relatorios/top-clientes?limite=10"), tokenAdmin))
                .andExpect(jsonPath("$[0].totalComprado").value(300.00))
                .andExpect(jsonPath("$[0].pedidos").value(1))
                .andExpect(jsonPath("$[1].totalComprado").value(100.00));
    }

    @Test
    void contasVencendoRespeitaAJanelaDeDias() throws Exception {
        mvc.perform(comToken(post("/api/financeiro/receber"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"descricao\":\"Vence em 3 dias\",\"valor\":100.00,\"vencimento\":\"" + LocalDate.now().plusDays(3) + "\"}"))
                .andExpect(status().isCreated());
        mvc.perform(comToken(post("/api/financeiro/pagar"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"descricao\":\"Vence em 20 dias\",\"valor\":100.00,\"vencimento\":\"" + LocalDate.now().plusDays(20) + "\"}"))
                .andExpect(status().isCreated());
        mvc.perform(comToken(get("/api/relatorios/contas-vencendo?dias=7"), tokenAdmin))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].descricao").value("Vence em 3 dias"))
                .andExpect(jsonPath("$[0].tipo").value("RECEBER"));
        mvc.perform(comToken(get("/api/relatorios/contas-vencendo?dias=30"), tokenAdmin))
                .andExpect(jsonPath("$.length()").value(2));
    }

    @Test
    void auditoriaRegistraCriacoesETransicoes() throws Exception {
        montarCenario();
        mvc.perform(comToken(get("/api/auditoria?entidade=Pedido"), tokenAdmin))
                .andExpect(jsonPath("$.totalElements").value(org.hamcrest.Matchers.greaterThanOrEqualTo(5)));
        mvc.perform(comToken(get("/api/auditoria?entidade=Cliente"), tokenAdmin))
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.content[0].acao").value("CRIACAO"))
                .andExpect(jsonPath("$.content[0].usuario").value("admin@test.local"));
    }

    @Test
    void auditoriaFiltraPorEntidadeId() throws Exception {
        long clienteId = criarCliente(tokenAdmin, "52998224725");
        mvc.perform(comToken(get("/api/auditoria?entidade=Cliente&entidadeId=" + clienteId), tokenAdmin))
                .andExpect(jsonPath("$.totalElements").value(1));
        mvc.perform(comToken(get("/api/auditoria?entidade=Cliente&entidadeId=99999"), tokenAdmin))
                .andExpect(jsonPath("$.totalElements").value(0));
    }
}
