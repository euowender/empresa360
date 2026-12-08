package br.com.euowender.empresa360.controle;

import br.com.euowender.empresa360.dto.Pagina;

import br.com.euowender.empresa360.dto.RelatorioDtos.AuditoriaResponse;
import br.com.euowender.empresa360.servico.AuditoriaService;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auditoria")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Auditoria", description = "Trilha de auditoria (ADMIN)")
public class AuditoriaController {

    private final AuditoriaService auditoria;

    public AuditoriaController(AuditoriaService auditoria) { this.auditoria = auditoria; }

    @GetMapping
    public Pagina<AuditoriaResponse> listar(@RequestParam(required = false) String entidade,
                                          @RequestParam(required = false) Long entidadeId,
                                          Pageable pageable) {
        return Pagina.de(auditoria.listar(entidade, entidadeId, pageable));
    }
}
