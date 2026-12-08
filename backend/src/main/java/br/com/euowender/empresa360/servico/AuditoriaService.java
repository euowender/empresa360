package br.com.euowender.empresa360.servico;

import br.com.euowender.empresa360.dominio.Auditoria;
import br.com.euowender.empresa360.dto.RelatorioDtos.AuditoriaResponse;
import br.com.euowender.empresa360.repositorio.AuditoriaRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;

@Service
public class AuditoriaService {

    private final AuditoriaRepository auditoria;
    private final Clock relogio;

    public AuditoriaService(AuditoriaRepository auditoria, Clock relogio) {
        this.auditoria = auditoria;
        this.relogio = relogio;
    }

    @Transactional
    public void registrar(String entidade, Long entidadeId, String acao, String detalhe, String usuario) {
        auditoria.save(new Auditoria(entidade, entidadeId, acao, detalhe, usuario, LocalDateTime.now(relogio)));
    }

    @Transactional(readOnly = true)
    public Page<AuditoriaResponse> listar(String entidade, Long entidadeId, Pageable pageable) {
        return auditoria.buscar(entidade, entidadeId, pageable).map(a -> new AuditoriaResponse(
                a.getId(), a.getEntidade(), a.getEntidadeId(), a.getAcao(), a.getDetalhe(), a.getUsuario(), a.getRegistradoEm()));
    }
}
