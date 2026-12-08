package br.com.euowender.empresa360.repositorio;

import br.com.euowender.empresa360.dominio.Pedido;
import br.com.euowender.empresa360.dominio.StatusPedido;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public interface PedidoRepository extends JpaRepository<Pedido, Long> {

    @Query("SELECT p FROM Pedido p WHERE (:status IS NULL OR p.status = :status) " +
           "AND (:clienteId IS NULL OR p.cliente.id = :clienteId)")
    Page<Pedido> buscar(@Param("status") StatusPedido status, @Param("clienteId") Long clienteId, Pageable pageable);

    @Query("SELECT COALESCE(SUM(p.total), 0) FROM Pedido p WHERE p.status IN :statuses " +
           "AND p.criadoEm >= :de AND p.criadoEm < :ate")
    BigDecimal somarVendas(@Param("statuses") List<StatusPedido> statuses,
                           @Param("de") LocalDateTime de, @Param("ate") LocalDateTime ate);

    @Query("SELECT COUNT(p) FROM Pedido p WHERE p.status IN :statuses " +
           "AND p.criadoEm >= :de AND p.criadoEm < :ate")
    long contarVendas(@Param("statuses") List<StatusPedido> statuses,
                      @Param("de") LocalDateTime de, @Param("ate") LocalDateTime ate);

    @Query("SELECT YEAR(p.criadoEm), MONTH(p.criadoEm), SUM(p.total), COUNT(p) FROM Pedido p " +
           "WHERE p.status IN :statuses AND p.criadoEm >= :de AND p.criadoEm < :ate " +
           "GROUP BY YEAR(p.criadoEm), MONTH(p.criadoEm) ORDER BY YEAR(p.criadoEm), MONTH(p.criadoEm)")
    List<Object[]> vendasPorMes(@Param("statuses") List<StatusPedido> statuses,
                                @Param("de") LocalDateTime de, @Param("ate") LocalDateTime ate);

    @Query("SELECT YEAR(p.criadoEm), MONTH(p.criadoEm), DAY(p.criadoEm), SUM(p.total), COUNT(p) FROM Pedido p " +
           "WHERE p.status IN :statuses AND p.criadoEm >= :de AND p.criadoEm < :ate " +
           "GROUP BY YEAR(p.criadoEm), MONTH(p.criadoEm), DAY(p.criadoEm) " +
           "ORDER BY YEAR(p.criadoEm), MONTH(p.criadoEm), DAY(p.criadoEm)")
    List<Object[]> vendasPorDia(@Param("statuses") List<StatusPedido> statuses,
                                @Param("de") LocalDateTime de, @Param("ate") LocalDateTime ate);

    @Query("SELECT i.produto.id, i.produtoNome, SUM(i.quantidade), SUM(i.subtotal) FROM ItemPedido i " +
           "WHERE i.pedido.status IN :statuses GROUP BY i.produto.id, i.produtoNome ORDER BY SUM(i.quantidade) DESC")
    List<Object[]> topProdutos(@Param("statuses") List<StatusPedido> statuses, Pageable pageable);

    @Query("SELECT p.cliente.id, p.cliente.nome, SUM(p.total), COUNT(p) FROM Pedido p " +
           "WHERE p.status IN :statuses GROUP BY p.cliente.id, p.cliente.nome ORDER BY SUM(p.total) DESC")
    List<Object[]> topClientes(@Param("statuses") List<StatusPedido> statuses, Pageable pageable);
}
