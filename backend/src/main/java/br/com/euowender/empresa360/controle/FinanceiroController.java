package br.com.euowender.empresa360.controle;

import br.com.euowender.empresa360.dto.Pagina;

import br.com.euowender.empresa360.dominio.StatusConta;
import br.com.euowender.empresa360.dominio.TipoConta;
import br.com.euowender.empresa360.dto.FinanceiroDtos.*;
import br.com.euowender.empresa360.seguranca.UsuarioAutenticado;
import br.com.euowender.empresa360.servico.FinanceiroService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/financeiro")
@PreAuthorize("hasAnyRole('ADMIN','FINANCEIRO')")
@Tag(name = "Financeiro", description = "Contas a receber/pagar, fluxo de caixa e inadimplência")
public class FinanceiroController {

    private final FinanceiroService financeiro;

    public FinanceiroController(FinanceiroService financeiro) { this.financeiro = financeiro; }

    @GetMapping("/receber")
    public Pagina<ContaResponse> receber(@RequestParam(required = false) StatusConta status,
                                       @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate de,
                                       @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate,
                                       Pageable pageable) {
        return Pagina.de(financeiro.listar(TipoConta.RECEBER, status, de, ate, pageable));
    }

    @GetMapping("/pagar")
    public Pagina<ContaResponse> pagar(@RequestParam(required = false) StatusConta status,
                                     @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate de,
                                     @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate,
                                     Pageable pageable) {
        return Pagina.de(financeiro.listar(TipoConta.PAGAR, status, de, ate, pageable));
    }

    @PostMapping("/receber")
    @ResponseStatus(HttpStatus.CREATED)
    public ContaResponse lancarReceber(@Valid @RequestBody ContaRequest req,
                                       @AuthenticationPrincipal UsuarioAutenticado autor) {
        return financeiro.lancarManual(TipoConta.RECEBER, req, autor.email());
    }

    @PostMapping("/pagar")
    @ResponseStatus(HttpStatus.CREATED)
    public ContaResponse lancarPagar(@Valid @RequestBody ContaRequest req,
                                     @AuthenticationPrincipal UsuarioAutenticado autor) {
        return financeiro.lancarManual(TipoConta.PAGAR, req, autor.email());
    }

    @PostMapping("/receber/{id}/baixar")
    public ContaResponse baixarReceber(@PathVariable Long id, @Valid @RequestBody BaixaRequest req,
                                       @AuthenticationPrincipal UsuarioAutenticado autor) {
        return financeiro.baixar(id, TipoConta.RECEBER, req, autor.email());
    }

    @PostMapping("/pagar/{id}/baixar")
    public ContaResponse baixarPagar(@PathVariable Long id, @Valid @RequestBody BaixaRequest req,
                                     @AuthenticationPrincipal UsuarioAutenticado autor) {
        return financeiro.baixar(id, TipoConta.PAGAR, req, autor.email());
    }

    @GetMapping("/fluxo-caixa")
    public FluxoCaixaResponse fluxoCaixa(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate de,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate) {
        return financeiro.fluxoCaixa(de, ate);
    }

    @GetMapping("/inadimplencia")
    public InadimplenciaResponse inadimplencia() {
        return financeiro.inadimplencia();
    }
}
