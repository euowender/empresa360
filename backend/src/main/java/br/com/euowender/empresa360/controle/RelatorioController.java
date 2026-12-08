package br.com.euowender.empresa360.controle;

import br.com.euowender.empresa360.dto.FinanceiroDtos.ContaResponse;
import br.com.euowender.empresa360.dto.RelatorioDtos.*;
import br.com.euowender.empresa360.servico.FinanceiroService;
import br.com.euowender.empresa360.servico.RelatorioService;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@Tag(name = "Dashboard e relatórios", description = "Indicadores e relatórios gerenciais")
public class RelatorioController {

    private final RelatorioService relatorios;
    private final FinanceiroService financeiro;

    public RelatorioController(RelatorioService relatorios, FinanceiroService financeiro) {
        this.relatorios = relatorios;
        this.financeiro = financeiro;
    }

    @GetMapping("/api/dashboard/resumo")
    public DashboardResponse resumo() {
        return relatorios.dashboard();
    }

    @GetMapping("/api/relatorios/vendas-por-periodo")
    public List<VendaPeriodo> vendasPorPeriodo(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate de,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate,
            @RequestParam(defaultValue = "MES") String agrupar) {
        return relatorios.vendasPorPeriodo(de, ate, agrupar);
    }

    @GetMapping("/api/relatorios/top-produtos")
    public List<TopProduto> topProdutos(@RequestParam(defaultValue = "10") int limite) {
        return relatorios.topProdutos(Math.max(1, Math.min(limite, 100)));
    }

    @GetMapping("/api/relatorios/top-clientes")
    public List<TopCliente> topClientes(@RequestParam(defaultValue = "10") int limite) {
        return relatorios.topClientes(Math.max(1, Math.min(limite, 100)));
    }

    @GetMapping("/api/relatorios/contas-vencendo")
    public List<ContaResponse> contasVencendo(@RequestParam(defaultValue = "7") int dias) {
        return financeiro.contasVencendo(Math.max(0, dias));
    }
}
