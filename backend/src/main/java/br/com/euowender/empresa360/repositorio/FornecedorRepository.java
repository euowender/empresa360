package br.com.euowender.empresa360.repositorio;

import br.com.euowender.empresa360.dominio.Fornecedor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FornecedorRepository extends JpaRepository<Fornecedor, Long> {
    boolean existsByDocumento(String documento);
    boolean existsByDocumentoAndIdNot(String documento, Long id);

    @Query("SELECT f FROM Fornecedor f WHERE (:busca IS NULL OR :busca = '' " +
           "OR LOWER(f.nome) LIKE LOWER(CONCAT('%', :busca, '%')) " +
           "OR f.documento LIKE CONCAT('%', :busca, '%') " +
           "OR LOWER(f.email) LIKE LOWER(CONCAT('%', :busca, '%')))")
    Page<Fornecedor> buscar(@Param("busca") String busca, Pageable pageable);
}
