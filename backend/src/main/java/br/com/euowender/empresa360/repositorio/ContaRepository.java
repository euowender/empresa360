package br.com.euowender.empresa360.repositorio;

import br.com.euowender.empresa360.dominio.ContaFinanceira;
import br.com.euowender.empresa360.dominio.OrigemConta;
import br.com.euowender.empresa360.dominio.StatusConta;
import br.com.euowender.empresa360.dominio.TipoConta;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface ContaRepository extends JpaRepository<ContaFinanceira, Long> {

    @Query("SELECT c FROM ContaFinanceira c WHERE c.tipo = :tipo " +
           "AND (:statusPersistido IS NULL OR c.status = :statusPersistido) " +
           "AND (:vencida IS NULL OR (:vencida = TRUE AND c.vencimento < :hoje) OR (:vencida = FALSE AND c.vencimento >= :hoje)) " +
           "AND (:de IS NULL OR c.vencimento >= :de) AND (:ate IS NULL OR c.vencimento <= :ate)")
    Page<ContaFinanceira> buscar(@Param("tipo") TipoConta tipo,
                                 @Param("statusPersistido") StatusConta statusPersistido,
                                 @Param("vencida") Boolean vencida,
                                 @Param("hoje") LocalDate hoje,
                                 @Param("de") LocalDate de, @Param("ate") LocalDate ate, Pageable pageable);

    List<ContaFinanceira> findByOrigemTipoAndOrigemIdOrderByParcelaNumeroAsc(OrigemConta origemTipo, Long origemId);

    @Query("SELECT COALESCE(SUM(c.valor), 0) FROM ContaFinanceira c WHERE c.tipo = :tipo AND c.status = :status")
    BigDecimal somarPorTipoEStatus(@Param("tipo") TipoConta tipo, @Param("status") StatusConta status);

    List<ContaFinanceira> findByTipoAndStatusAndVencimentoBeforeOrderByVencimentoAsc(TipoConta tipo, StatusConta status, LocalDate data);

    List<ContaFinanceira> findByStatusAndVencimentoBetweenOrderByVencimentoAsc(StatusConta status, LocalDate de, LocalDate ate);

    @Query("SELECT YEAR(c.pagoEm), MONTH(c.pagoEm), c.tipo, SUM(c.valor) FROM ContaFinanceira c " +
           "WHERE c.status = 'PAGA' AND c.pagoEm >= :de AND c.pagoEm <= :ate " +
           "GROUP BY YEAR(c.pagoEm), MONTH(c.pagoEm), c.tipo ORDER BY YEAR(c.pagoEm), MONTH(c.pagoEm)")
    List<Object[]> fluxoRealizado(@Param("de") LocalDate de, @Param("ate") LocalDate ate);

    @Query("SELECT YEAR(c.vencimento), MONTH(c.vencimento), c.tipo, SUM(c.valor) FROM ContaFinanceira c " +
           "WHERE c.status = 'ABERTA' AND c.vencimento >= :de AND c.vencimento <= :ate " +
           "GROUP BY YEAR(c.vencimento), MONTH(c.vencimento), c.tipo ORDER BY YEAR(c.vencimento), MONTH(c.vencimento)")
    List<Object[]> fluxoPrevisto(@Param("de") LocalDate de, @Param("ate") LocalDate ate);
}
