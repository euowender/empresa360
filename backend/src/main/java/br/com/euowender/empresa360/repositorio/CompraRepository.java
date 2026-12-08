package br.com.euowender.empresa360.repositorio;

import br.com.euowender.empresa360.dominio.Compra;
import br.com.euowender.empresa360.dominio.StatusCompra;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CompraRepository extends JpaRepository<Compra, Long> {
    @Query("SELECT c FROM Compra c WHERE (:status IS NULL OR c.status = :status) " +
           "AND (:fornecedorId IS NULL OR c.fornecedor.id = :fornecedorId)")
    Page<Compra> buscar(@Param("status") StatusCompra status, @Param("fornecedorId") Long fornecedorId, Pageable pageable);
}
