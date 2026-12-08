package br.com.euowender.empresa360.controle;

import br.com.euowender.empresa360.dto.Pagina;

import br.com.euowender.empresa360.dto.ProdutoDtos.*;
import br.com.euowender.empresa360.seguranca.UsuarioAutenticado;
import br.com.euowender.empresa360.servico.ProdutoService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@Tag(name = "Produtos e estoque", description = "Produtos, movimentações e alertas de estoque")
public class ProdutoController {

    private final ProdutoService produtos;

    public ProdutoController(ProdutoService produtos) { this.produtos = produtos; }

    @GetMapping("/api/produtos")
    public Pagina<ProdutoResponse> listar(@RequestParam(required = false) String busca,
                                        @RequestParam(defaultValue = "false") boolean abaixoMinimo,
                                        Pageable pageable) {
        return Pagina.de(produtos.listar(busca, abaixoMinimo, pageable));
    }

    @GetMapping("/api/produtos/{id}")
    public ProdutoResponse buscar(@PathVariable Long id) {
        return produtos.buscarPorId(id);
    }

    @PostMapping("/api/produtos")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','ESTOQUE')")
    public ProdutoResponse criar(@Valid @RequestBody ProdutoRequest req,
                                 @AuthenticationPrincipal UsuarioAutenticado autor) {
        return produtos.criar(req, autor.email());
    }

    @PutMapping("/api/produtos/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','ESTOQUE')")
    public ProdutoResponse atualizar(@PathVariable Long id, @Valid @RequestBody ProdutoRequest req,
                                     @AuthenticationPrincipal UsuarioAutenticado autor) {
        return produtos.atualizar(id, req, autor.email());
    }

    @DeleteMapping("/api/produtos/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ADMIN','ESTOQUE')")
    public void inativar(@PathVariable Long id, @AuthenticationPrincipal UsuarioAutenticado autor) {
        produtos.inativar(id, autor.email());
    }

    @PostMapping("/api/produtos/{id}/movimentacoes")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','ESTOQUE')")
    public MovimentacaoResponse movimentar(@PathVariable Long id, @Valid @RequestBody MovimentacaoRequest req,
                                           @AuthenticationPrincipal UsuarioAutenticado autor) {
        return produtos.movimentar(id, req, autor.email());
    }

    @GetMapping("/api/produtos/{id}/movimentacoes")
    public Pagina<MovimentacaoResponse> movimentacoes(@PathVariable Long id, Pageable pageable) {
        return Pagina.de(produtos.listarMovimentacoes(id, pageable));
    }

    @GetMapping("/api/estoque/alertas")
    public List<ProdutoResponse> alertas() {
        return produtos.alertas();
    }
}
