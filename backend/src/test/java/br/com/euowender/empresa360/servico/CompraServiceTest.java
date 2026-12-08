package br.com.euowender.empresa360.servico;

import br.com.euowender.empresa360.dominio.*;
import br.com.euowender.empresa360.dto.CompraDtos.CompraRequest;
import br.com.euowender.empresa360.dto.CompraDtos.ItemCompraRequest;
import br.com.euowender.empresa360.dto.CompraDtos.ReceberCompraRequest;
import br.com.euowender.empresa360.excecao.ConflitoException;
import br.com.euowender.empresa360.excecao.RegraNegocioException;
import br.com.euowender.empresa360.repositorio.CompraRepository;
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
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class CompraServiceTest {

    @Mock CompraRepository compras;
    @Mock FornecedorService fornecedores;
    @Mock ProdutoService produtos;
    @Mock EstoqueService estoque;
    @Mock FinanceiroService financeiro;
    @Mock AuditoriaService auditoria;

    CompraService servico;
    Fornecedor fornecedor;
    Produto produto;
    UsuarioAutenticado estoqueUser = new UsuarioAutenticado(3L, "estoque@test.local", "Est", Papel.ESTOQUE);

    @BeforeEach
    void preparar() {
        servico = new CompraService(compras, fornecedores, produtos, estoque, financeiro, auditoria,
                Clock.fixed(Instant.parse("2026-12-08T13:00:00Z"), ZoneId.of("America/Sao_Paulo")));
        fornecedor = new Fornecedor("Fornecedor", "11222333000181", TipoPessoa.JURIDICA, null, null, null, LocalDateTime.now());
        produto = new Produto("SKU-1", "Produto", null, new BigDecimal("100.00"), 0, "UN", LocalDateTime.now());
        when(fornecedores.buscar(1L)).thenReturn(fornecedor);
        when(produtos.buscar(1L)).thenReturn(produto);
        when(compras.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void criarCalculaTotalDosItens() {
        var resposta = servico.criar(new CompraRequest(1L,
                List.of(new ItemCompraRequest(1L, 3, new BigDecimal("10.50"))), null), estoqueUser);
        assertThat(resposta.total()).isEqualByComparingTo("31.50");
        assertThat(resposta.status()).isEqualTo(StatusCompra.RASCUNHO);
        assertThat(resposta.itens().get(0).subtotal()).isEqualByComparingTo("31.50");
    }

    @Test
    void fornecedorInativoEhRecusado() {
        fornecedor.setAtivo(false);
        assertThatThrownBy(() -> servico.criar(new CompraRequest(1L,
                List.of(new ItemCompraRequest(1L, 1, BigDecimal.TEN)), null), estoqueUser))
                .isInstanceOf(RegraNegocioException.class);
    }

    @Test
    void produtoInativoEhRecusado() {
        produto.setAtivo(false);
        assertThatThrownBy(() -> servico.criar(new CompraRequest(1L,
                List.of(new ItemCompraRequest(1L, 1, BigDecimal.TEN)), null), estoqueUser))
                .isInstanceOf(RegraNegocioException.class);
    }

    private Compra compraExistente(StatusCompra status) {
        Compra compra = new Compra(fornecedor, null, "estoque@test.local", LocalDateTime.now());
        compra.adicionarItem(new ItemCompra(produto, 5, new BigDecimal("10.00")));
        compra.setTotal(new BigDecimal("50.00"));
        compra.setStatus(status);
        compra.setNumero("PC-0001");
        when(compras.findById(1L)).thenReturn(Optional.of(compra));
        return compra;
    }

    @Test
    void enviarMoveParaEnviada() {
        compraExistente(StatusCompra.RASCUNHO);
        assertThat(servico.enviar(1L, estoqueUser).status()).isEqualTo(StatusCompra.ENVIADA);
    }

    @ParameterizedTest
    @CsvSource({"ENVIADA", "RECEBIDA", "CANCELADA"})
    void enviarForaDeRascunhoEhConflito(StatusCompra status) {
        compraExistente(status);
        assertThatThrownBy(() -> servico.enviar(1L, estoqueUser)).isInstanceOf(ConflitoException.class);
    }

    @Test
    void receberEntraEstoqueEGeraContasAPagar() {
        compraExistente(StatusCompra.ENVIADA);
        var resposta = servico.receber(1L, new ReceberCompraRequest(2, LocalDate.of(2027, 1, 5)), estoqueUser);
        assertThat(resposta.status()).isEqualTo(StatusCompra.RECEBIDA);
        verify(estoque).entrada(eq(produto), eq(5), eq(new BigDecimal("10.00")), any(), eq("COMPRA"), any());
        verify(financeiro).gerarPagarDeCompra(any(), eq(2), eq(LocalDate.of(2027, 1, 5)));
    }

    @ParameterizedTest
    @CsvSource({"RASCUNHO", "RECEBIDA", "CANCELADA"})
    void receberForaDeEnviadaEhConflito(StatusCompra status) {
        compraExistente(status);
        assertThatThrownBy(() -> servico.receber(1L, new ReceberCompraRequest(1, LocalDate.now()), estoqueUser))
                .isInstanceOf(ConflitoException.class);
    }

    @Test
    void cancelarRecebidaEhConflito() {
        compraExistente(StatusCompra.RECEBIDA);
        assertThatThrownBy(() -> servico.cancelar(1L, estoqueUser)).isInstanceOf(ConflitoException.class);
    }

    @Test
    void cancelarEnviadaFunciona() {
        compraExistente(StatusCompra.ENVIADA);
        assertThat(servico.cancelar(1L, estoqueUser).status()).isEqualTo(StatusCompra.CANCELADA);
    }
}
