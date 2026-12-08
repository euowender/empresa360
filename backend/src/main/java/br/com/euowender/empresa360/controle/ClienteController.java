package br.com.euowender.empresa360.controle;

import br.com.euowender.empresa360.dto.Pagina;

import br.com.euowender.empresa360.dto.PessoaDtos.PessoaRequest;
import br.com.euowender.empresa360.dto.PessoaDtos.PessoaResponse;
import br.com.euowender.empresa360.seguranca.UsuarioAutenticado;
import br.com.euowender.empresa360.servico.ClienteService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/clientes")
@Tag(name = "Clientes", description = "Cadastro de clientes")
public class ClienteController {

    private final ClienteService clientes;

    public ClienteController(ClienteService clientes) { this.clientes = clientes; }

    @GetMapping
    public Pagina<PessoaResponse> listar(@RequestParam(required = false) String busca, Pageable pageable) {
        return Pagina.de(clientes.listar(busca, pageable));
    }

    @GetMapping("/{id}")
    public PessoaResponse buscar(@PathVariable Long id) {
        return clientes.buscarPorId(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','VENDEDOR')")
    public PessoaResponse criar(@Valid @RequestBody PessoaRequest req,
                                @AuthenticationPrincipal UsuarioAutenticado autor) {
        return clientes.criar(req, autor.email());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','VENDEDOR')")
    public PessoaResponse atualizar(@PathVariable Long id, @Valid @RequestBody PessoaRequest req,
                                    @AuthenticationPrincipal UsuarioAutenticado autor) {
        return clientes.atualizar(id, req, autor.email());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ADMIN','VENDEDOR')")
    public void inativar(@PathVariable Long id, @AuthenticationPrincipal UsuarioAutenticado autor) {
        clientes.inativar(id, autor.email());
    }
}
