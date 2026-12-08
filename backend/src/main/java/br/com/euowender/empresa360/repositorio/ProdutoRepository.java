package br.com.euowender.empresa360.repositorio;

import br.com.euowender.empresa360.dominio.Produto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface ProdutoRepository extends JpaRepository<Produto, Long> {
    boolean existsBySkuIgnoreCase(String sku);
    boolean existsBySkuIgnoreCaseAndIdNot(String sku, Long id);
    long countByAtivoTrue();

    @Query("SELECT p FROM Produto p WHERE (:busca IS NULL OR :busca = '' " +
           "OR LOWER(p.nome) LIKE LOWER(CONCAT('%', :busca, '%')) " +
           "OR LOWER(p.sku) LIKE LOWER(CONCAT('%', :busca, '%'))) " +
           "AND (:abaixoMinimo = FALSE OR p.estoqueAtual <= p.estoqueMinimo)")
    Page<Produto> buscar(@Param("busca") String busca, @Param("abaixoMinimo") boolean abaixoMinimo, Pageable pageable);

    @Query("SELECT p FROM Produto p WHERE p.ativo = TRUE AND p.estoqueAtual <= p.estoqueMinimo ORDER BY p.nome ASC")
    List<Produto> findAbaixoMinimo();

    @Query("SELECT COUNT(p) FROM Produto p WHERE p.ativo = TRUE AND p.estoqueAtual <= p.estoqueMinimo")
    long contarAbaixoMinimo();
}
