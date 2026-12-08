package br.com.euowender.empresa360.repositorio;

import br.com.euowender.empresa360.dominio.Auditoria;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuditoriaRepository extends JpaRepository<Auditoria, Long> {
    @Query("SELECT a FROM Auditoria a WHERE (:entidade IS NULL OR :entidade = '' OR a.entidade = :entidade) " +
           "AND (:entidadeId IS NULL OR a.entidadeId = :entidadeId)")
    Page<Auditoria> buscar(@Param("entidade") String entidade, @Param("entidadeId") Long entidadeId, Pageable pageable);
}
