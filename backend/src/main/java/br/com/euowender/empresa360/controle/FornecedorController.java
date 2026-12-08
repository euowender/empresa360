package br.com.euowender.empresa360.controle;

import br.com.euowender.empresa360.dto.Pagina;

import br.com.euowender.empresa360.dto.PessoaDtos.PessoaRequest;
import br.com.euowender.empresa360.dto.PessoaDtos.PessoaResponse;
import br.com.euowender.empresa360.seguranca.UsuarioAutenticado;
import br.com.euowender.empresa360.servico.FornecedorService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/fornecedores")
@Tag(name = "Fornecedores", description = "Cadastro de fornecedores")
public class FornecedorController {

    private final FornecedorService fornecedores;

    public FornecedorController(FornecedorService fornecedores) { this.fornecedores = fornecedores; }

    @GetMapping
    public Pagina<PessoaResponse> listar(@RequestParam(required = false) String busca, Pageable pageable) {
        return Pagina.de(fornecedores.listar(busca, pageable));
    }

    @GetMapping("/{id}")
    public PessoaResponse buscar(@PathVariable Long id) {
        return fornecedores.buscarPorId(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','ESTOQUE')")
    public PessoaResponse criar(@Valid @RequestBody PessoaRequest req,
                                @AuthenticationPrincipal UsuarioAutenticado autor) {
        return fornecedores.criar(req, autor.email());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','ESTOQUE')")
    public PessoaResponse atualizar(@PathVariable Long id, @Valid @RequestBody PessoaRequest req,
                                    @AuthenticationPrincipal UsuarioAutenticado autor) {
        return fornecedores.atualizar(id, req, autor.email());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ADMIN','ESTOQUE')")
    public void inativar(@PathVariable Long id, @AuthenticationPrincipal UsuarioAutenticado autor) {
        fornecedores.inativar(id, autor.email());
    }
}
