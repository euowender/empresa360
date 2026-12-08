package br.com.euowender.empresa360.controle;

import br.com.euowender.empresa360.dto.Pagina;

import br.com.euowender.empresa360.dominio.StatusPedido;
import br.com.euowender.empresa360.dto.PedidoDtos.*;
import br.com.euowender.empresa360.seguranca.UsuarioAutenticado;
import br.com.euowender.empresa360.servico.PedidoService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/pedidos")
@Tag(name = "Pedidos de venda", description = "Ciclo de vida do pedido: confirmar, faturar, entregar, cancelar")
public class PedidoController {

    private final PedidoService pedidos;

    public PedidoController(PedidoService pedidos) { this.pedidos = pedidos; }

    @GetMapping
    public Pagina<PedidoResponse> listar(@RequestParam(required = false) StatusPedido status,
                                       @RequestParam(required = false) Long clienteId, Pageable pageable) {
        return Pagina.de(pedidos.listar(status, clienteId, pageable));
    }

    @GetMapping("/{id}")
    public PedidoResponse buscar(@PathVariable Long id) {
        return pedidos.buscarPorId(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','VENDEDOR')")
    public PedidoResponse criar(@Valid @RequestBody PedidoRequest req,
                                @AuthenticationPrincipal UsuarioAutenticado autor) {
        return pedidos.criar(req, autor);
    }

    @PostMapping("/{id}/confirmar")
    @PreAuthorize("hasAnyRole('ADMIN','VENDEDOR')")
    public PedidoResponse confirmar(@PathVariable Long id, @AuthenticationPrincipal UsuarioAutenticado autor) {
        return pedidos.confirmar(id, autor);
    }

    @PostMapping("/{id}/faturar")
    @PreAuthorize("hasAnyRole('ADMIN','VENDEDOR','FINANCEIRO')")
    public PedidoResponse faturar(@PathVariable Long id, @Valid @RequestBody FaturarRequest req,
                                  @AuthenticationPrincipal UsuarioAutenticado autor) {
        return pedidos.faturar(id, req, autor);
    }

    @PostMapping("/{id}/entregar")
    @PreAuthorize("hasAnyRole('ADMIN','VENDEDOR')")
    public PedidoResponse entregar(@PathVariable Long id, @AuthenticationPrincipal UsuarioAutenticado autor) {
        return pedidos.entregar(id, autor);
    }

    @PostMapping("/{id}/cancelar")
    @PreAuthorize("hasAnyRole('ADMIN','VENDEDOR')")
    public PedidoResponse cancelar(@PathVariable Long id, @AuthenticationPrincipal UsuarioAutenticado autor) {
        return pedidos.cancelar(id, autor);
    }
}
