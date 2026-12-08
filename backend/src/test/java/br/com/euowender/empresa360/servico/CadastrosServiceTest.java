package br.com.euowender.empresa360.servico;

import br.com.euowender.empresa360.dominio.*;
import br.com.euowender.empresa360.dto.PessoaDtos.PessoaRequest;
import br.com.euowender.empresa360.dto.ProdutoDtos.MovimentacaoRequest;
import br.com.euowender.empresa360.dto.ProdutoDtos.ProdutoRequest;
import br.com.euowender.empresa360.dto.UsuarioDtos.UsuarioRequest;
import br.com.euowender.empresa360.dto.UsuarioDtos.UsuarioUpdateRequest;
import br.com.euowender.empresa360.excecao.ConflitoException;
import br.com.euowender.empresa360.excecao.NaoEncontradoException;
import br.com.euowender.empresa360.excecao.RegraNegocioException;
import br.com.euowender.empresa360.repositorio.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class CadastrosServiceTest {

    @Mock ClienteRepository clientesRepo;
    @Mock FornecedorRepository fornecedoresRepo;
    @Mock ProdutoRepository produtosRepo;
    @Mock MovimentacaoRepository movimentacoesRepo;
    @Mock UsuarioRepository usuariosRepo;
    @Mock EstoqueService estoque;
    @Mock AuditoriaService auditoria;
    @Mock PasswordEncoder passwordEncoder;

    ClienteService clienteService;
    FornecedorService fornecedorService;
    ProdutoService produtoService;
    UsuarioService usuarioService;
    Clock relogio = Clock.fixed(Instant.parse("2026-12-08T13:00:00Z"), ZoneId.of("America/Sao_Paulo"));

    @BeforeEach
    void preparar() {
        clienteService = new ClienteService(clientesRepo, auditoria, relogio);
        fornecedorService = new FornecedorService(fornecedoresRepo, auditoria, relogio);
        produtoService = new ProdutoService(produtosRepo, movimentacoesRepo, estoque, auditoria, relogio);
        usuarioService = new UsuarioService(usuariosRepo, passwordEncoder, auditoria, relogio);
        when(clientesRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(fornecedoresRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(produtosRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(usuariosRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(passwordEncoder.encode(any())).thenReturn("hash");
    }

    private PessoaRequest pessoa(String documento, TipoPessoa tipo) {
        return new PessoaRequest("Pessoa Teste", documento, tipo, "p@test.local", "11999990000", null);
    }

    @Test
    void clienteFisicaComCnpjEhRecusado() {
        assertThatThrownBy(() -> clienteService.criar(pessoa("11222333000181", TipoPessoa.FISICA), "u"))
                .isInstanceOf(RegraNegocioException.class).hasMessageContaining("CPF");
    }

    @Test
    void clienteJuridicaComCpfEhRecusado() {
        assertThatThrownBy(() -> clienteService.criar(pessoa("52998224725", TipoPessoa.JURIDICA), "u"))
                .isInstanceOf(RegraNegocioException.class).hasMessageContaining("CNPJ");
    }

    @Test
    void clienteComDocumentoDuplicadoEhConflito() {
        when(clientesRepo.existsByDocumento("52998224725")).thenReturn(true);
        assertThatThrownBy(() -> clienteService.criar(pessoa("52998224725", TipoPessoa.FISICA), "u"))
                .isInstanceOf(ConflitoException.class);
    }

    @Test
    void clienteGuardaDocumentoSoComDigitos() {
        var resposta = clienteService.criar(pessoa("529.982.247-25", TipoPessoa.FISICA), "u");
        assertThat(resposta.documento()).isEqualTo("52998224725");
        assertThat(resposta.ativo()).isTrue();
    }

    @Test
    void clienteInexistenteLancaNaoEncontrado() {
        when(clientesRepo.findById(99L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> clienteService.buscarPorId(99L)).isInstanceOf(NaoEncontradoException.class);
    }

    @Test
    void inativarClienteEhSoftDelete() {
        Cliente cliente = new Cliente("Cliente", "52998224725", TipoPessoa.FISICA, null, null, null, LocalDateTime.now());
        when(clientesRepo.findById(1L)).thenReturn(Optional.of(cliente));
        clienteService.inativar(1L, "u");
        assertThat(cliente.isAtivo()).isFalse();
    }

    @Test
    void fornecedorComDocumentoDuplicadoEhConflito() {
        when(fornecedoresRepo.existsByDocumento("11222333000181")).thenReturn(true);
        assertThatThrownBy(() -> fornecedorService.criar(pessoa("11222333000181", TipoPessoa.JURIDICA), "u"))
                .isInstanceOf(ConflitoException.class);
    }

    @Test
    void produtoNormalizaSkuEPreco() {
        var resposta = produtoService.criar(new ProdutoRequest(" abc-1 ", "Produto", null,
                new BigDecimal("10.999"), null, null), "u");
        assertThat(resposta.sku()).isEqualTo("ABC-1");
        assertThat(resposta.precoVenda()).isEqualByComparingTo("11.00");
        assertThat(resposta.estoqueAtual()).isZero();
        assertThat(resposta.unidade()).isEqualTo("UN");
    }

    @Test
    void produtoComSkuDuplicadoEhConflito() {
        when(produtosRepo.existsBySkuIgnoreCase("ABC-1")).thenReturn(true);
        assertThatThrownBy(() -> produtoService.criar(new ProdutoRequest("abc-1", "P", null,
                BigDecimal.TEN, 0, "UN"), "u")).isInstanceOf(ConflitoException.class);
    }

    @Test
    void movimentarProdutoInativoEhRecusado() {
        Produto produto = new Produto("SKU-1", "P", null, BigDecimal.TEN, 0, "UN", LocalDateTime.now());
        produto.setAtivo(false);
        when(produtosRepo.findById(1L)).thenReturn(Optional.of(produto));
        assertThatThrownBy(() -> produtoService.movimentar(1L,
                new MovimentacaoRequest(TipoMovimentacao.ENTRADA, 1, BigDecimal.TEN, "x"), "u"))
                .isInstanceOf(RegraNegocioException.class).hasMessageContaining("inativo");
    }

    @Test
    void usuarioComEmailDuplicadoEhConflito() {
        when(usuariosRepo.existsByEmailIgnoreCase("a@test.local")).thenReturn(true);
        assertThatThrownBy(() -> usuarioService.criar(
                new UsuarioRequest("A", "a@test.local", "senha123", Papel.ADMIN), "u"))
                .isInstanceOf(ConflitoException.class);
    }

    @Test
    void usuarioCriadoComEmailNormalizadoESenhaComHash() {
        var resposta = usuarioService.criar(
                new UsuarioRequest("Novo", "NOVO@Test.Local", "senha123", Papel.VENDEDOR), "u");
        assertThat(resposta.email()).isEqualTo("novo@test.local");
        assertThat(resposta.papel()).isEqualTo(Papel.VENDEDOR);
        assertThat(resposta.ativo()).isTrue();
    }

    @Test
    void atualizarUsuarioSemSenhaMantemHash() {
        Usuario usuario = new Usuario("Antigo", "a@test.local", "hash-antigo", Papel.VENDEDOR, LocalDateTime.now());
        when(usuariosRepo.findById(1L)).thenReturn(Optional.of(usuario));
        usuarioService.atualizar(1L, new UsuarioUpdateRequest("Novo Nome", "a@test.local", null, Papel.ADMIN), "u");
        assertThat(usuario.getSenhaHash()).isEqualTo("hash-antigo");
        assertThat(usuario.getPapel()).isEqualTo(Papel.ADMIN);
    }

    @Test
    void desativarUsuario() {
        Usuario usuario = new Usuario("A", "a@test.local", "hash", Papel.ADMIN, LocalDateTime.now());
        when(usuariosRepo.findById(1L)).thenReturn(Optional.of(usuario));
        var resposta = usuarioService.definirAtivo(1L, false, "u");
        assertThat(resposta.ativo()).isFalse();
    }
}
