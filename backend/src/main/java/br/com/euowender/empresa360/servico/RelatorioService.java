package br.com.euowender.empresa360.servico;

import br.com.euowender.empresa360.dominio.StatusConta;
import br.com.euowender.empresa360.dominio.StatusPedido;
import br.com.euowender.empresa360.dominio.TipoConta;
import br.com.euowender.empresa360.dto.RelatorioDtos.*;
import br.com.euowender.empresa360.repositorio.ClienteRepository;
import br.com.euowender.empresa360.repositorio.ContaRepository;
import br.com.euowender.empresa360.repositorio.PedidoRepository;
import br.com.euowender.empresa360.repositorio.ProdutoRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;

@Service
public class RelatorioService {

    static final List<StatusPedido> STATUS_VENDA = List.of(
            StatusPedido.CONFIRMADO, StatusPedido.FATURADO, StatusPedido.ENTREGUE);

    private final PedidoRepository pedidos;
    private final ContaRepository contas;
    private final ClienteRepository clientes;
    private final ProdutoRepository produtos;
    private final Clock relogio;

    public RelatorioService(PedidoRepository pedidos, ContaRepository contas,
                            ClienteRepository clientes, ProdutoRepository produtos, Clock relogio) {
        this.pedidos = pedidos;
        this.contas = contas;
        this.clientes = clientes;
        this.produtos = produtos;
        this.relogio = relogio;
    }

    @Transactional(readOnly = true)
    public DashboardResponse dashboard() {
        YearMonth mesAtual = YearMonth.now(relogio);
        LocalDateTime de = mesAtual.atDay(1).atStartOfDay();
        LocalDateTime ate = mesAtual.plusMonths(1).atDay(1).atStartOfDay();
        BigDecimal vendasMes = pedidos.somarVendas(STATUS_VENDA, de, ate);
        long pedidosMes = pedidos.contarVendas(STATUS_VENDA, de, ate);
        BigDecimal ticketMedio = pedidosMes == 0 ? BigDecimal.ZERO.setScale(2)
                : vendasMes.divide(BigDecimal.valueOf(pedidosMes), 2, RoundingMode.HALF_UP);
        return new DashboardResponse(
                vendasMes, pedidosMes, ticketMedio,
                contas.somarPorTipoEStatus(TipoConta.RECEBER, StatusConta.ABERTA),
                contas.somarPorTipoEStatus(TipoConta.PAGAR, StatusConta.ABERTA),
                produtos.contarAbaixoMinimo(),
                clientes.countByAtivoTrue(),
                produtos.countByAtivoTrue());
    }

    @Transactional(readOnly = true)
    public List<VendaPeriodo> vendasPorPeriodo(LocalDate de, LocalDate ate, String agrupar) {
        LocalDate inicio = de == null ? LocalDate.now(relogio).withDayOfYear(1) : de;
        LocalDate fim = ate == null ? LocalDate.now(relogio) : ate;
        LocalDateTime deTs = inicio.atStartOfDay();
        LocalDateTime ateTs = fim.plusDays(1).atStartOfDay();
        if ("DIA".equalsIgnoreCase(agrupar)) {
            return pedidos.vendasPorDia(STATUS_VENDA, deTs, ateTs).stream()
                    .map(l -> new VendaPeriodo(
                            LocalDate.of(num(l[0]), num(l[1]), num(l[2])).toString(),
                            (BigDecimal) l[3], ((Number) l[4]).longValue()))
                    .toList();
        }
        return pedidos.vendasPorMes(STATUS_VENDA, deTs, ateTs).stream()
                .map(l -> new VendaPeriodo(
                        YearMonth.of(num(l[0]), num(l[1])).toString(),
                        (BigDecimal) l[2], ((Number) l[3]).longValue()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<TopProduto> topProdutos(int limite) {
        return pedidos.topProdutos(STATUS_VENDA, PageRequest.of(0, limite)).stream()
                .map(l -> new TopProduto(((Number) l[0]).longValue(), (String) l[1],
                        ((Number) l[2]).longValue(), (BigDecimal) l[3]))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<TopCliente> topClientes(int limite) {
        return pedidos.topClientes(STATUS_VENDA, PageRequest.of(0, limite)).stream()
                .map(l -> new TopCliente(((Number) l[0]).longValue(), (String) l[1],
                        (BigDecimal) l[2], ((Number) l[3]).longValue()))
                .toList();
    }

    private static int num(Object o) {
        return ((Number) o).intValue();
    }
}
