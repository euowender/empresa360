package br.com.euowender.empresa360.controle;

import br.com.euowender.empresa360.dto.Pagina;

import br.com.euowender.empresa360.dto.UsuarioDtos.*;
import br.com.euowender.empresa360.seguranca.UsuarioAutenticado;
import br.com.euowender.empresa360.servico.UsuarioService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/usuarios")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Usuários", description = "Gestão de usuários (ADMIN)")
public class UsuarioController {

    private final UsuarioService usuarios;

    public UsuarioController(UsuarioService usuarios) { this.usuarios = usuarios; }

    @GetMapping
    public Pagina<UsuarioResponse> listar(Pageable pageable) {
        return Pagina.de(usuarios.listar(pageable));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UsuarioResponse criar(@Valid @RequestBody UsuarioRequest req,
                                 @AuthenticationPrincipal UsuarioAutenticado autor) {
        return usuarios.criar(req, autor.email());
    }

    @PutMapping("/{id}")
    public UsuarioResponse atualizar(@PathVariable Long id, @Valid @RequestBody UsuarioUpdateRequest req,
                                     @AuthenticationPrincipal UsuarioAutenticado autor) {
        return usuarios.atualizar(id, req, autor.email());
    }

    @PatchMapping("/{id}/ativo")
    public UsuarioResponse ativo(@PathVariable Long id, @Valid @RequestBody AtivoRequest req,
                                 @AuthenticationPrincipal UsuarioAutenticado autor) {
        return usuarios.definirAtivo(id, req.ativo(), autor.email());
    }
}
