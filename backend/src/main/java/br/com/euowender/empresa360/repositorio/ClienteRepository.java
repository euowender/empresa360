package br.com.euowender.empresa360.repositorio;

import br.com.euowender.empresa360.dominio.Cliente;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ClienteRepository extends JpaRepository<Cliente, Long> {
    boolean existsByDocumento(String documento);
    boolean existsByDocumentoAndIdNot(String documento, Long id);
    long countByAtivoTrue();

    @Query("SELECT c FROM Cliente c WHERE (:busca IS NULL OR :busca = '' " +
           "OR LOWER(c.nome) LIKE LOWER(CONCAT('%', :busca, '%')) " +
           "OR c.documento LIKE CONCAT('%', :busca, '%') " +
           "OR LOWER(c.email) LIKE LOWER(CONCAT('%', :busca, '%')))")
    Page<Cliente> buscar(@Param("busca") String busca, Pageable pageable);
}
