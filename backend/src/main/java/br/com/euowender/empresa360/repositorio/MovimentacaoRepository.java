package br.com.euowender.empresa360.repositorio;

import br.com.euowender.empresa360.dominio.MovimentacaoEstoque;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MovimentacaoRepository extends JpaRepository<MovimentacaoEstoque, Long> {
    Page<MovimentacaoEstoque> findByProdutoIdOrderByCriadoEmDescIdDesc(Long produtoId, Pageable pageable);
}
