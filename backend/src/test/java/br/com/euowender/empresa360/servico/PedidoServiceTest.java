package br.com.euowender.empresa360.servico;

import br.com.euowender.empresa360.dominio.*;
import br.com.euowender.empresa360.dto.PedidoDtos.FaturarRequest;
import br.com.euowender.empresa360.dto.PedidoDtos.ItemPedidoRequest;
import br.com.euowender.empresa360.dto.PedidoDtos.PedidoRequest;
import br.com.euowender.empresa360.excecao.ConflitoException;
import br.com.euowender.empresa360.excecao.RegraNegocioException;
import br.com.euowender.empresa360.repositorio.PedidoRepository;
import br.com.euowender.empresa360.seguranca.UsuarioAutenticado;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class PedidoServiceTest {

    @Mock PedidoRepository pedidos;
    @Mock ClienteService clientes;
    @Mock ProdutoService produtos;
    @Mock EstoqueService estoque;
    @Mock FinanceiroService financeiro;
    @Mock AuditoriaService auditoria;

    PedidoService servico;
    Cliente cliente;
    Produto produto;
    UsuarioAutenticado admin = new UsuarioAutenticado(1L, "admin@test.local", "Admin", Papel.ADMIN);
    UsuarioAutenticado vendedor = new UsuarioAutenticado(2L, "vendedor@test.local", "Vend", Papel.VENDEDOR);

    @BeforeEach
    void preparar() {
        servico = new PedidoService(pedidos, clientes, produtos, estoque, financeiro, auditoria,
                Clock.fixed(Instant.parse("2026-12-08T13:00:00Z"), ZoneId.of("America/Sao_Paulo")));
        cliente = new Cliente("Cliente", "52998224725", TipoPessoa.FISICA, null, null, null, LocalDateTime.now());
        produto = new Produto("SKU-1", "Produto", null, new BigDecimal("100.00"), 0, "UN", LocalDateTime.now());
        produto.setEstoqueAtual(50);
        when(clientes.buscar(1L)).thenReturn(cliente);
        when(produtos.buscar(1L)).thenReturn(produto);
        when(pedidos.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    private PedidoRequest pedidoComDesconto(String desconto) {
        return new PedidoRequest(1L, List.of(new ItemPedidoRequest(1L, 2)), new BigDecimal(desconto), null);
    }

    @ParameterizedTest
    @CsvSource({
            "ADMIN, 30, true", "ADMIN, 30.01, false", "ADMIN, 0, true",
            "VENDEDOR, 10, true", "VENDEDOR, 10.01, false", "VENDEDOR, 15, false",
            "FINANCEIRO, 1, false", "ESTOQUE, 0.01, false"
    })
    void tetoDeDescontoPorPapel(Papel papel, String desconto, boolean permitido) {
        UsuarioAutenticado autor = new UsuarioAutenticado(9L, "x@test.local", "X", papel);
        if (permitido) {
            assertThat(servico.criar(pedidoComDesconto(desconto), autor).status()).isEqualTo(StatusPedido.RASCUNHO);
        } else {
            assertThatThrownBy(() -> servico.criar(pedidoComDesconto(desconto), autor))
                    .isInstanceOf(RegraNegocioException.class).hasMessageContaining("teto");
        }
    }

    @Test
    void calculaSubtotalDescontoETotal() {
        var resposta = servico.criar(pedidoComDesconto("10"), vendedor);
        assertThat(resposta.subtotal()).isEqualByComparingTo("200.00");
        assertThat(resposta.descontoValor()).isEqualByComparingTo("20.00");
        assertThat(resposta.total()).isEqualByComparingTo("180.00");
        assertThat(resposta.itens().get(0).precoUnitario()).isEqualByComparingTo("100.00");
    }

    @Test
    void descontoNuloViraZero() {
        var resposta = servico.criar(new PedidoRequest(1L, List.of(new ItemPedidoRequest(1L, 1)), null, null), vendedor);
        assertThat(resposta.descontoPercentual()).isEqualByComparingTo("0.00");
        assertThat(resposta.total()).isEqualByComparingTo("100.00");
    }

    @Test
    void itensRepetidosSaoAgrupados() {
        var resposta = servico.criar(new PedidoRequest(1L,
                List.of(new ItemPedidoRequest(1L, 1), new ItemPedidoRequest(1L, 3)), BigDecimal.ZERO, null), vendedor);
        assertThat(resposta.itens()).hasSize(1);
        assertThat(resposta.itens().get(0).quantidade()).isEqualTo(4);
        assertThat(resposta.subtotal()).isEqualByComparingTo("400.00");
    }

    @Test
    void clienteInativoNaoRecebePedido() {
        cliente.setAtivo(false);
        assertThatThrownBy(() -> servico.criar(pedidoComDesconto("0"), vendedor))
                .isInstanceOf(RegraNegocioException.class).hasMessageContaining("inativo");
    }

    @Test
    void produtoInativoNaoEntraNoPedido() {
        produto.setAtivo(false);
        assertThatThrownBy(() -> servico.criar(pedidoComDesconto("0"), vendedor))
                .isInstanceOf(RegraNegocioException.class).hasMessageContaining("inativo");
    }

    private Pedido pedidoExistente(StatusPedido status) {
        Pedido pedido = new Pedido(cliente, BigDecimal.ZERO, null, "vendedor@test.local", LocalDateTime.now());
        pedido.adicionarItem(new ItemPedido(produto, 2, new BigDecimal("100.00")));
        pedido.setSubtotal(new BigDecimal("200.00"));
        pedido.setTotal(new BigDecimal("200.00"));
        pedido.setStatus(status);
        pedido.setNumero("PV-0001");
        when(pedidos.findById(1L)).thenReturn(Optional.of(pedido));
        return pedido;
    }

    @Test
    void confirmarBaixaEstoqueERegistraHistorico() {
        Pedido pedido = pedidoExistente(StatusPedido.RASCUNHO);
        var resposta = servico.confirmar(1L, vendedor);
        assertThat(resposta.status()).isEqualTo(StatusPedido.CONFIRMADO);
        verify(estoque).saida(eq(produto), eq(2), any(), eq("PEDIDO"), any());
        assertThat(pedido.getHistorico()).hasSize(1);
        assertThat(pedido.getHistorico().get(0).getStatusAnterior()).isEqualTo(StatusPedido.RASCUNHO);
    }

    @Test
    void confirmarSemSaldoPropagaConflito() {
        pedidoExistente(StatusPedido.RASCUNHO);
        when(estoque.saida(any(), anyInt(), any(), any(), any()))
                .thenThrow(new ConflitoException("Estoque insuficiente"));
        assertThatThrownBy(() -> servico.confirmar(1L, vendedor)).isInstanceOf(ConflitoException.class);
    }

    @Test
    void faturarGeraContasERegistraTransicao() {
        pedidoExistente(StatusPedido.CONFIRMADO);
        var resposta = servico.faturar(1L, new FaturarRequest(3, LocalDate.of(2027, 1, 10)), admin);
        assertThat(resposta.status()).isEqualTo(StatusPedido.FATURADO);
        verify(financeiro).gerarReceberDePedido(any(), eq(3), eq(LocalDate.of(2027, 1, 10)));
    }

    @ParameterizedTest
    @CsvSource({"RASCUNHO", "FATURADO", "ENTREGUE", "CANCELADO"})
    void faturarForaDeConfirmadoEhConflito(StatusPedido status) {
        pedidoExistente(status);
        assertThatThrownBy(() -> servico.faturar(1L, new FaturarRequest(1, LocalDate.now()), admin))
                .isInstanceOf(ConflitoException.class).hasMessageContaining("Transição inválida");
    }

    @ParameterizedTest
    @CsvSource({"RASCUNHO", "CONFIRMADO", "ENTREGUE", "CANCELADO"})
    void entregarForaDeFaturadoEhConflito(StatusPedido status) {
        pedidoExistente(status);
        assertThatThrownBy(() -> servico.entregar(1L, admin)).isInstanceOf(ConflitoException.class);
    }

    @Test
    void cancelarRascunhoNaoEstornaEstoque() {
        pedidoExistente(StatusPedido.RASCUNHO);
        var resposta = servico.cancelar(1L, admin);
        assertThat(resposta.status()).isEqualTo(StatusPedido.CANCELADO);
        verify(estoque, never()).estornarSaida(any(), anyInt(), any(), any(), any());
    }

    @Test
    void cancelarConfirmadoEstornaEstoque() {
        pedidoExistente(StatusPedido.CONFIRMADO);
        servico.cancelar(1L, admin);
        verify(estoque).estornarSaida(eq(produto), eq(2), any(), eq("PEDIDO"), any());
        verify(financeiro).cancelarAbertasDaOrigem(OrigemConta.PEDIDO, null);
    }

    @Test
    void cancelarFaturadoComParcelaPagaEhConflito() {
        pedidoExistente(StatusPedido.FATURADO);
        when(financeiro.existePagaDaOrigem(any(), any())).thenReturn(true);
        assertThatThrownBy(() -> servico.cancelar(1L, admin))
                .isInstanceOf(ConflitoException.class).hasMessageContaining("parcela já paga");
    }

    @Test
    void cancelarEntregueEhConflito() {
        pedidoExistente(StatusPedido.ENTREGUE);
        assertThatThrownBy(() -> servico.cancelar(1L, admin)).isInstanceOf(ConflitoException.class);
    }

    @Test
    void fluxoCompletoAteEntregue() {
        Pedido pedido = pedidoExistente(StatusPedido.RASCUNHO);
        servico.confirmar(1L, vendedor);
        servico.faturar(1L, new FaturarRequest(2, LocalDate.of(2027, 1, 10)), admin);
        var resposta = servico.entregar(1L, vendedor);
        assertThat(resposta.status()).isEqualTo(StatusPedido.ENTREGUE);
        assertThat(pedido.getHistorico()).hasSize(3);
    }
}
