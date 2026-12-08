package br.com.euowender.empresa360.integracao;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class PedidoFluxoTest extends BaseTest {

    @Test
    void criaPedidoComTotaisEHistorico() throws Exception {
        long clienteId = criarCliente(tokenAdmin, "52998224725");
        long produtoId = criarProduto(tokenAdmin, "PV-1", "100.00", 0);
        long pedidoId = criarPedido(tokenVendedor, clienteId, produtoId, 2, "10");
        mvc.perform(comToken(get("/api/pedidos/" + pedidoId), tokenAdmin))
                .andExpect(jsonPath("$.status").value("RASCUNHO"))
                .andExpect(jsonPath("$.numero").value(containsString("PV-")))
                .andExpect(jsonPath("$.subtotal").value(200.00))
                .andExpect(jsonPath("$.descontoValor").value(20.00))
                .andExpect(jsonPath("$.total").value(180.00))
                .andExpect(jsonPath("$.cliente.nome").value("Cliente Teste"))
                .andExpect(jsonPath("$.historico[0].statusNovo").value("RASCUNHO"));
    }

    @Test
    void vendedorAcimaDoTetoDeDescontoRetorna422() throws Exception {
        long clienteId = criarCliente(tokenAdmin, "52998224725");
        long produtoId = criarProduto(tokenAdmin, "PV-2", "100.00", 0);
        mvc.perform(comToken(post("/api/pedidos"), tokenVendedor)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clienteId\":" + clienteId + ",\"itens\":[{\"produtoId\":" + produtoId
                                + ",\"quantidade\":1}],\"descontoPercentual\":15}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.detail").value(containsString("teto")));
        // ADMIN pode até 30%
        mvc.perform(comToken(post("/api/pedidos"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clienteId\":" + clienteId + ",\"itens\":[{\"produtoId\":" + produtoId
                                + ",\"quantidade\":1}],\"descontoPercentual\":30}"))
                .andExpect(status().isCreated());
    }

    @Test
    void confirmarBaixaEstoque() throws Exception {
        long clienteId = criarCliente(tokenAdmin, "52998224725");
        long produtoId = criarProduto(tokenAdmin, "PV-3", "50.00", 0);
        entradaEstoque(tokenEstoque, produtoId, 10, "20.00");
        long pedidoId = criarPedido(tokenVendedor, clienteId, produtoId, 4, "0");
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/confirmar"), tokenVendedor))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMADO"));
        mvc.perform(comToken(get("/api/produtos/" + produtoId), tokenAdmin))
                .andExpect(jsonPath("$.estoqueAtual").value(6));
    }

    @Test
    void confirmarSemSaldoRetorna409EMantemRascunho() throws Exception {
        long clienteId = criarCliente(tokenAdmin, "52998224725");
        long produtoId = criarProduto(tokenAdmin, "PV-4", "50.00", 0);
        entradaEstoque(tokenEstoque, produtoId, 2, "20.00");
        long pedidoId = criarPedido(tokenVendedor, clienteId, produtoId, 5, "0");
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/confirmar"), tokenVendedor))
                .andExpect(status().isConflict());
        mvc.perform(comToken(get("/api/pedidos/" + pedidoId), tokenAdmin))
                .andExpect(jsonPath("$.status").value("RASCUNHO"));
        mvc.perform(comToken(get("/api/produtos/" + produtoId), tokenAdmin))
                .andExpect(jsonPath("$.estoqueAtual").value(2));
    }

    @Test
    void faturarGeraContasAReceberParceladas() throws Exception {
        long clienteId = criarCliente(tokenAdmin, "52998224725");
        long produtoId = criarProduto(tokenAdmin, "PV-5", "100.00", 0);
        entradaEstoque(tokenEstoque, produtoId, 10, "40.00");
        long pedidoId = criarPedido(tokenVendedor, clienteId, produtoId, 1, "0");
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/confirmar"), tokenVendedor)).andExpect(status().isOk());
        String vencimento = LocalDate.now().plusDays(10).toString();
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/faturar"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"parcelas\":3,\"primeiroVencimento\":\"" + vencimento + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FATURADO"));
        mvc.perform(comToken(get("/api/financeiro/receber"), tokenFinanceiro))
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.content[0].valor").value(33.33))
                .andExpect(jsonPath("$.content[0].origemTipo").value("PEDIDO"))
                .andExpect(jsonPath("$.content[0].totalParcelas").value(3));
    }

    @Test
    void entregarAposFaturar() throws Exception {
        long clienteId = criarCliente(tokenAdmin, "52998224725");
        long produtoId = criarProduto(tokenAdmin, "PV-6", "100.00", 0);
        entradaEstoque(tokenEstoque, produtoId, 5, "40.00");
        long pedidoId = criarPedido(tokenAdmin, clienteId, produtoId, 1, "0");
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/confirmar"), tokenAdmin)).andExpect(status().isOk());
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/entregar"), tokenAdmin))
                .andExpect(status().isConflict());
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/faturar"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"parcelas\":1,\"primeiroVencimento\":\"" + LocalDate.now().plusDays(5) + "\"}"))
                .andExpect(status().isOk());
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/entregar"), tokenAdmin))
                .andExpect(jsonPath("$.status").value("ENTREGUE"))
                .andExpect(jsonPath("$.historico.length()").value(4));
    }

    @Test
    void cancelarConfirmadoEstornaEstoque() throws Exception {
        long clienteId = criarCliente(tokenAdmin, "52998224725");
        long produtoId = criarProduto(tokenAdmin, "PV-7", "100.00", 0);
        entradaEstoque(tokenEstoque, produtoId, 10, "40.00");
        long pedidoId = criarPedido(tokenAdmin, clienteId, produtoId, 3, "0");
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/confirmar"), tokenAdmin)).andExpect(status().isOk());
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/cancelar"), tokenAdmin))
                .andExpect(jsonPath("$.status").value("CANCELADO"));
        mvc.perform(comToken(get("/api/produtos/" + produtoId), tokenAdmin))
                .andExpect(jsonPath("$.estoqueAtual").value(10));
    }

    @Test
    void cancelarFaturadoCancelaContasAbertas() throws Exception {
        long clienteId = criarCliente(tokenAdmin, "52998224725");
        long produtoId = criarProduto(tokenAdmin, "PV-8", "100.00", 0);
        entradaEstoque(tokenEstoque, produtoId, 5, "40.00");
        long pedidoId = criarPedido(tokenAdmin, clienteId, produtoId, 1, "0");
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/confirmar"), tokenAdmin)).andExpect(status().isOk());
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/faturar"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"parcelas\":2,\"primeiroVencimento\":\"" + LocalDate.now().plusDays(10) + "\"}"))
                .andExpect(status().isOk());
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/cancelar"), tokenAdmin)).andExpect(status().isOk());
        mvc.perform(comToken(get("/api/financeiro/receber?status=CANCELADA"), tokenFinanceiro))
                .andExpect(jsonPath("$.totalElements").value(2));
        mvc.perform(comToken(get("/api/produtos/" + produtoId), tokenAdmin))
                .andExpect(jsonPath("$.estoqueAtual").value(5));
    }

    @Test
    void cancelarComParcelaPagaRetorna409() throws Exception {
        long clienteId = criarCliente(tokenAdmin, "52998224725");
        long produtoId = criarProduto(tokenAdmin, "PV-9", "100.00", 0);
        entradaEstoque(tokenEstoque, produtoId, 5, "40.00");
        long pedidoId = criarPedido(tokenAdmin, clienteId, produtoId, 1, "0");
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/confirmar"), tokenAdmin)).andExpect(status().isOk());
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/faturar"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"parcelas\":2,\"primeiroVencimento\":\"" + LocalDate.now().plusDays(10) + "\"}"))
                .andExpect(status().isOk());
        MvcResult contas = mvc.perform(comToken(get("/api/financeiro/receber"), tokenFinanceiro))
                .andExpect(status().isOk()).andReturn();
        long contaId = ((Number) JsonPath.read(contas.getResponse().getContentAsString(), "$.content[0].id")).longValue();
        mvc.perform(comToken(post("/api/financeiro/receber/" + contaId + "/baixar"), tokenFinanceiro)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"pagoEm\":\"" + LocalDate.now() + "\",\"formaPagamento\":\"PIX\"}"))
                .andExpect(status().isOk());
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/cancelar"), tokenAdmin))
                .andExpect(status().isConflict());
    }

    @Test
    void transicoesInvalidasRetornam409() throws Exception {
        long clienteId = criarCliente(tokenAdmin, "52998224725");
        long produtoId = criarProduto(tokenAdmin, "PV-10", "100.00", 0);
        long pedidoId = criarPedido(tokenAdmin, clienteId, produtoId, 1, "0");
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/faturar"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"parcelas\":1,\"primeiroVencimento\":\"" + LocalDate.now() + "\"}"))
                .andExpect(status().isConflict());
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/entregar"), tokenAdmin))
                .andExpect(status().isConflict());
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/cancelar"), tokenAdmin)).andExpect(status().isOk());
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/confirmar"), tokenAdmin))
                .andExpect(status().isConflict());
        mvc.perform(comToken(post("/api/pedidos/" + pedidoId + "/cancelar"), tokenAdmin))
                .andExpect(status().isConflict());
    }

    @Test
    void listaPedidosComFiltroPorStatusECliente() throws Exception {
        long clienteId = criarCliente(tokenAdmin, "52998224725");
        long outroCliente = criarCliente(tokenAdmin, "11144477735");
        long produtoId = criarProduto(tokenAdmin, "PV-11", "100.00", 0);
        criarPedido(tokenAdmin, clienteId, produtoId, 1, "0");
        criarPedido(tokenAdmin, outroCliente, produtoId, 1, "0");
        mvc.perform(comToken(get("/api/pedidos?status=RASCUNHO"), tokenAdmin))
                .andExpect(jsonPath("$.totalElements").value(2));
        mvc.perform(comToken(get("/api/pedidos?clienteId=" + clienteId), tokenAdmin))
                .andExpect(jsonPath("$.totalElements").value(1));
        mvc.perform(comToken(get("/api/pedidos?status=ENTREGUE"), tokenAdmin))
                .andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    void pedidoSemItensRetorna400() throws Exception {
        long clienteId = criarCliente(tokenAdmin, "52998224725");
        mvc.perform(comToken(post("/api/pedidos"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clienteId\":" + clienteId + ",\"itens\":[]}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void pedidoDeClienteInexistenteRetorna404() throws Exception {
        long produtoId = criarProduto(tokenAdmin, "PV-12", "100.00", 0);
        mvc.perform(comToken(post("/api/pedidos"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clienteId\":99999,\"itens\":[{\"produtoId\":" + produtoId + ",\"quantidade\":1}]}"))
                .andExpect(status().isNotFound());
    }
}
