package br.com.euowender.empresa360.controle;

import br.com.euowender.empresa360.dto.Pagina;

import br.com.euowender.empresa360.dominio.StatusCompra;
import br.com.euowender.empresa360.dto.CompraDtos.*;
import br.com.euowender.empresa360.seguranca.UsuarioAutenticado;
import br.com.euowender.empresa360.servico.CompraService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/compras")
@Tag(name = "Compras", description = "Pedidos ao fornecedor e recebimento")
public class CompraController {

    private final CompraService compras;

    public CompraController(CompraService compras) { this.compras = compras; }

    @GetMapping
    public Pagina<CompraResponse> listar(@RequestParam(required = false) StatusCompra status,
                                       @RequestParam(required = false) Long fornecedorId, Pageable pageable) {
        return Pagina.de(compras.listar(status, fornecedorId, pageable));
    }

    @GetMapping("/{id}")
    public CompraResponse buscar(@PathVariable Long id) {
        return compras.buscarPorId(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','ESTOQUE')")
    public CompraResponse criar(@Valid @RequestBody CompraRequest req,
                                @AuthenticationPrincipal UsuarioAutenticado autor) {
        return compras.criar(req, autor);
    }

    @PostMapping("/{id}/enviar")
    @PreAuthorize("hasAnyRole('ADMIN','ESTOQUE')")
    public CompraResponse enviar(@PathVariable Long id, @AuthenticationPrincipal UsuarioAutenticado autor) {
        return compras.enviar(id, autor);
    }

    @PostMapping("/{id}/receber")
    @PreAuthorize("hasAnyRole('ADMIN','ESTOQUE')")
    public CompraResponse receber(@PathVariable Long id, @Valid @RequestBody ReceberCompraRequest req,
                                  @AuthenticationPrincipal UsuarioAutenticado autor) {
        return compras.receber(id, req, autor);
    }

    @PostMapping("/{id}/cancelar")
    @PreAuthorize("hasAnyRole('ADMIN','ESTOQUE')")
    public CompraResponse cancelar(@PathVariable Long id, @AuthenticationPrincipal UsuarioAutenticado autor) {
        return compras.cancelar(id, autor);
    }
}
