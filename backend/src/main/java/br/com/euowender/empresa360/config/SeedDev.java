package br.com.euowender.empresa360.config;

import br.com.euowender.empresa360.dominio.*;
import br.com.euowender.empresa360.dto.CompraDtos.CompraRequest;
import br.com.euowender.empresa360.dto.CompraDtos.ItemCompraRequest;
import br.com.euowender.empresa360.dto.CompraDtos.ReceberCompraRequest;
import br.com.euowender.empresa360.dto.FinanceiroDtos.ContaRequest;
import br.com.euowender.empresa360.dto.PedidoDtos.FaturarRequest;
import br.com.euowender.empresa360.dto.PedidoDtos.ItemPedidoRequest;
import br.com.euowender.empresa360.dto.PedidoDtos.PedidoRequest;
import br.com.euowender.empresa360.dto.PessoaDtos.EnderecoDTO;
import br.com.euowender.empresa360.dto.PessoaDtos.PessoaRequest;
import br.com.euowender.empresa360.dto.ProdutoDtos.MovimentacaoRequest;
import br.com.euowender.empresa360.dto.ProdutoDtos.ProdutoRequest;
import br.com.euowender.empresa360.repositorio.UsuarioRepository;
import br.com.euowender.empresa360.seguranca.UsuarioAutenticado;
import br.com.euowender.empresa360.servico.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Seed de demonstração (perfil dev): usuários do contrato, cadastros, produtos com estoque,
 * pedidos em vários status e lançamentos financeiros para o dashboard nascer com dados.
 */
@Component
public class SeedDev implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(SeedDev.class);

    private final boolean habilitado;
    private final UsuarioRepository usuarios;
    private final PasswordEncoder passwordEncoder;
    private final ClienteService clientes;
    private final FornecedorService fornecedores;
    private final ProdutoService produtos;
    private final PedidoService pedidos;
    private final CompraService compras;
    private final FinanceiroService financeiro;
    private final Clock relogio;

    public SeedDev(@Value("${app.seed.enabled:false}") boolean habilitado,
                   UsuarioRepository usuarios, PasswordEncoder passwordEncoder,
                   ClienteService clientes, FornecedorService fornecedores, ProdutoService produtos,
                   PedidoService pedidos, CompraService compras, FinanceiroService financeiro, Clock relogio) {
        this.habilitado = habilitado;
        this.usuarios = usuarios;
        this.passwordEncoder = passwordEncoder;
        this.clientes = clientes;
        this.fornecedores = fornecedores;
        this.produtos = produtos;
        this.pedidos = pedidos;
        this.compras = compras;
        this.financeiro = financeiro;
        this.relogio = relogio;
    }

    @Override
    public void run(String... args) {
        if (!habilitado || usuarios.count() > 0) return;
        LocalDate hoje = LocalDate.now(relogio);
        Usuario admin = criarUsuario("Administrador", "admin@empresa360.local", "admin123", Papel.ADMIN);
        criarUsuario("Fernanda Financeiro", "financeiro@empresa360.local", "financ123", Papel.FINANCEIRO);
        criarUsuario("Victor Vendas", "vendedor@empresa360.local", "venda123", Papel.VENDEDOR);
        criarUsuario("Eduardo Estoque", "estoque@empresa360.local", "estoque123", Papel.ESTOQUE);
        UsuarioAutenticado autorAdmin = new UsuarioAutenticado(admin.getId(), admin.getEmail(), admin.getNome(), Papel.ADMIN);
        String autor = admin.getEmail();

        EnderecoDTO enderecoSp = new EnderecoDTO("Av. Paulista", "1000", "Sala 10", "Bela Vista", "São Paulo", "SP", "01310-100");
        var cliente1 = clientes.criar(new PessoaRequest("Comércio Horizonte Ltda", "11222333000181", TipoPessoa.JURIDICA,
                "contato@horizonte.example", "11988887777", enderecoSp), autor);
        var cliente2 = clientes.criar(new PessoaRequest("Maria Silva", "52998224725", TipoPessoa.FISICA,
                "maria@example.com", "11977776666", enderecoSp), autor);
        var cliente3 = clientes.criar(new PessoaRequest("Tech Parts ME", "04252011000110", TipoPessoa.JURIDICA,
                "compras@techparts.example", "1133334444", enderecoSp), autor);
        clientes.criar(new PessoaRequest("João Pereira", "11144477735", TipoPessoa.FISICA,
                "joao@example.com", "11966665555", enderecoSp), autor);

        var fornecedor1 = fornecedores.criar(new PessoaRequest("Distribuidora Nacional SA", "33000167000101", TipoPessoa.JURIDICA,
                "vendas@distribuidora.example", "1144445555", enderecoSp), autor);
        fornecedores.criar(new PessoaRequest("Suprimentos Express Ltda", "60701190000104", TipoPessoa.JURIDICA,
                "pedidos@suprimentos.example", "1155556666", enderecoSp), autor);

        var notebook = produtos.criar(new ProdutoRequest("NB-001", "Notebook 14 polegadas", "Notebook corporativo 16GB RAM",
                new BigDecimal("3499.90"), 5, "UN"), autor);
        var mouse = produtos.criar(new ProdutoRequest("MS-001", "Mouse sem fio", "Mouse óptico sem fio",
                new BigDecimal("89.90"), 20, "UN"), autor);
        var teclado = produtos.criar(new ProdutoRequest("TC-001", "Teclado mecânico", "Teclado ABNT2 switches azuis",
                new BigDecimal("249.90"), 10, "UN"), autor);
        var monitor = produtos.criar(new ProdutoRequest("MN-001", "Monitor 24 polegadas", "Monitor Full HD IPS",
                new BigDecimal("899.90"), 3, "UN"), autor);
        var cabo = produtos.criar(new ProdutoRequest("CB-001", "Cabo HDMI 2m", "Cabo HDMI 2.1",
                new BigDecimal("39.90"), 50, "UN"), autor);

        // Estoque inicial via compra recebida (gera contas a pagar)
        var compra = compras.criar(new CompraRequest(fornecedor1.id(), List.of(
                new ItemCompraRequest(notebook.id(), 20, new BigDecimal("2600.00")),
                new ItemCompraRequest(mouse.id(), 100, new BigDecimal("45.00")),
                new ItemCompraRequest(teclado.id(), 40, new BigDecimal("130.00")),
                new ItemCompraRequest(monitor.id(), 10, new BigDecimal("620.00")),
                new ItemCompraRequest(cabo.id(), 200, new BigDecimal("18.00"))), "Compra inicial de demonstração"), autorAdmin);
        compras.enviar(compra.id(), autorAdmin);
        compras.receber(compra.id(), new ReceberCompraRequest(3, hoje.plusDays(15)), autorAdmin);

        // Pedido entregue e faturado com parcela vencida (inadimplência de exemplo)
        var p1 = pedidos.criar(new PedidoRequest(cliente1.id(), List.of(
                new ItemPedidoRequest(notebook.id(), 2), new ItemPedidoRequest(mouse.id(), 4)),
                new BigDecimal("5"), "Pedido de demonstração entregue"), autorAdmin);
        pedidos.confirmar(p1.id(), autorAdmin);
        pedidos.faturar(p1.id(), new FaturarRequest(3, hoje.minusDays(40)), autorAdmin);
        pedidos.entregar(p1.id(), autorAdmin);

        // Pedido faturado com parcelas a vencer
        var p2 = pedidos.criar(new PedidoRequest(cliente2.id(), List.of(
                new ItemPedidoRequest(teclado.id(), 1), new ItemPedidoRequest(cabo.id(), 3)),
                BigDecimal.ZERO, "Pedido de demonstração faturado"), autorAdmin);
        pedidos.confirmar(p2.id(), autorAdmin);
        pedidos.faturar(p2.id(), new FaturarRequest(2, hoje.plusDays(5)), autorAdmin);

        // Pedido confirmado aguardando faturamento
        var p3 = pedidos.criar(new PedidoRequest(cliente3.id(), List.of(
                new ItemPedidoRequest(monitor.id(), 2)),
                new BigDecimal("10"), "Pedido confirmado"), autorAdmin);
        pedidos.confirmar(p3.id(), autorAdmin);

        // Pedido em rascunho e um cancelado
        pedidos.criar(new PedidoRequest(cliente1.id(), List.of(new ItemPedidoRequest(mouse.id(), 10)),
                BigDecimal.ZERO, "Rascunho de demonstração"), autorAdmin);
        var p5 = pedidos.criar(new PedidoRequest(cliente2.id(), List.of(new ItemPedidoRequest(cabo.id(), 5)),
                BigDecimal.ZERO, "Pedido cancelado"), autorAdmin);
        pedidos.confirmar(p5.id(), autorAdmin);
        pedidos.cancelar(p5.id(), autorAdmin);

        // Produto abaixo do mínimo para o alerta nascer aceso
        produtos.movimentar(monitor.id(), new MovimentacaoRequest(TipoMovimentacao.SAIDA, 6, null,
                "Saída para demonstração do alerta de estoque mínimo"), autor);

        // Lançamentos manuais: um vencido, um a vencer
        financeiro.lancarManual(TipoConta.PAGAR, new ContaRequest("Aluguel do escritório",
                new BigDecimal("2500.00"), hoje.plusDays(3)), autor);
        financeiro.lancarManual(TipoConta.RECEBER, new ContaRequest("Serviço avulso de consultoria",
                new BigDecimal("1200.00"), hoje.minusDays(10)), autor);

        log.info("Seed dev concluído: 4 usuários, clientes, produtos, pedidos e lançamentos criados.");
    }

    private Usuario criarUsuario(String nome, String email, String senha, Papel papel) {
        return usuarios.save(new Usuario(nome, email, passwordEncoder.encode(senha), papel, LocalDateTime.now(relogio)));
    }
}
