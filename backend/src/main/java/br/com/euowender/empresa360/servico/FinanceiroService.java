package br.com.euowender.empresa360.servico;

import br.com.euowender.empresa360.dominio.*;
import br.com.euowender.empresa360.dto.FinanceiroDtos.*;
import br.com.euowender.empresa360.excecao.ConflitoException;
import br.com.euowender.empresa360.excecao.NaoEncontradoException;
import br.com.euowender.empresa360.repositorio.ContaRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

@Service
public class FinanceiroService {

    private final ContaRepository contas;
    private final AuditoriaService auditoria;
    private final Clock relogio;

    public FinanceiroService(ContaRepository contas, AuditoriaService auditoria, Clock relogio) {
        this.contas = contas;
        this.auditoria = auditoria;
        this.relogio = relogio;
    }

    public LocalDate hoje() {
        return LocalDate.now(relogio);
    }

    @Transactional(readOnly = true)
    public Page<ContaResponse> listar(TipoConta tipo, StatusConta status, LocalDate de, LocalDate ate, Pageable pageable) {
        StatusConta persistido = null;
        Boolean vencida = null;
        if (status != null) {
            switch (status) {
                case VENCIDA -> { persistido = StatusConta.ABERTA; vencida = true; }
                case ABERTA -> { persistido = StatusConta.ABERTA; vencida = false; }
                case PAGA -> persistido = StatusConta.PAGA;
                case CANCELADA -> persistido = StatusConta.CANCELADA;
            }
        }
        return contas.buscar(tipo, persistido, vencida, hoje(), de, ate, pageable).map(this::paraResponse);
    }

    @Transactional
    public ContaResponse lancarManual(TipoConta tipo, ContaRequest req, String autor) {
        ContaFinanceira salva = contas.save(new ContaFinanceira(tipo, req.descricao().trim(),
                req.valor().setScale(2, RoundingMode.HALF_UP), req.vencimento(),
                OrigemConta.MANUAL, null, 1, 1, null, null, LocalDateTime.now(relogio)));
        auditoria.registrar("ContaFinanceira", salva.getId(), "CRIACAO",
                "Lançamento manual " + tipo + " de " + salva.getValor(), autor);
        return paraResponse(salva);
    }

    /** Gera as parcelas de um pedido faturado (contas a receber). */
    @Transactional
    public List<ContaFinanceira> gerarReceberDePedido(Pedido pedido, int parcelas, LocalDate primeiroVencimento) {
        List<ContaFinanceira> geradas = new ArrayList<>();
        for (ParcelasUtil.Parcela p : ParcelasUtil.dividir(pedido.getTotal(), parcelas, primeiroVencimento)) {
            geradas.add(contas.save(new ContaFinanceira(TipoConta.RECEBER,
                    "Pedido " + pedido.getNumero() + " - parcela " + p.numero() + "/" + parcelas,
                    p.valor(), p.vencimento(), OrigemConta.PEDIDO, pedido.getId(),
                    p.numero(), parcelas, pedido.getCliente(), null, LocalDateTime.now(relogio))));
        }
        return geradas;
    }

    /** Gera as parcelas de uma compra recebida (contas a pagar). */
    @Transactional
    public List<ContaFinanceira> gerarPagarDeCompra(Compra compra, int parcelas, LocalDate primeiroVencimento) {
        List<ContaFinanceira> geradas = new ArrayList<>();
        for (ParcelasUtil.Parcela p : ParcelasUtil.dividir(compra.getTotal(), parcelas, primeiroVencimento)) {
            geradas.add(contas.save(new ContaFinanceira(TipoConta.PAGAR,
                    "Compra " + compra.getNumero() + " - parcela " + p.numero() + "/" + parcelas,
                    p.valor(), p.vencimento(), OrigemConta.COMPRA, compra.getId(),
                    p.numero(), parcelas, null, compra.getFornecedor(), LocalDateTime.now(relogio))));
        }
        return geradas;
    }

    @Transactional
    public ContaResponse baixar(Long id, TipoConta tipoEsperado, BaixaRequest req, String autor) {
        ContaFinanceira conta = contas.findById(id)
                .filter(c -> c.getTipo() == tipoEsperado)
                .orElseThrow(() -> new NaoEncontradoException("Conta " + id + " não encontrada."));
        if (conta.getStatus() == StatusConta.PAGA) {
            throw new ConflitoException("Esta conta já foi baixada.");
        }
        if (conta.getStatus() == StatusConta.CANCELADA) {
            throw new ConflitoException("Conta cancelada não pode ser baixada.");
        }
        conta.setStatus(StatusConta.PAGA);
        conta.setPagoEm(req.pagoEm());
        conta.setFormaPagamento(req.formaPagamento());
        auditoria.registrar("ContaFinanceira", id, "BAIXA",
                "Conta " + tipoEsperado + " baixada via " + req.formaPagamento(), autor);
        return paraResponse(conta);
    }

    /** Cancela as contas em aberto de uma origem (ex.: pedido cancelado). Retorna quantas foram canceladas. */
    @Transactional
    public int cancelarAbertasDaOrigem(OrigemConta origem, Long origemId) {
        int canceladas = 0;
        for (ContaFinanceira c : contas.findByOrigemTipoAndOrigemIdOrderByParcelaNumeroAsc(origem, origemId)) {
            if (c.getStatus() == StatusConta.ABERTA) {
                c.setStatus(StatusConta.CANCELADA);
                canceladas++;
            }
        }
        return canceladas;
    }

    @Transactional(readOnly = true)
    public boolean existePagaDaOrigem(OrigemConta origem, Long origemId) {
        return contas.findByOrigemTipoAndOrigemIdOrderByParcelaNumeroAsc(origem, origemId).stream()
                .anyMatch(c -> c.getStatus() == StatusConta.PAGA);
    }

    @Transactional(readOnly = true)
    public FluxoCaixaResponse fluxoCaixa(LocalDate de, LocalDate ate) {
        LocalDate inicio = de == null ? hoje().minusYears(1) : de;
        LocalDate fim = ate == null ? hoje().plusYears(1) : ate;
        return new FluxoCaixaResponse(
                agrupar(contas.fluxoRealizado(inicio, fim)),
                agrupar(contas.fluxoPrevisto(inicio, fim)));
    }

    static List<MesFluxo> agrupar(List<Object[]> linhas) {
        Map<YearMonth, BigDecimal[]> porMes = new TreeMap<>();
        for (Object[] linha : linhas) {
            YearMonth mes = YearMonth.of(((Number) linha[0]).intValue(), ((Number) linha[1]).intValue());
            TipoConta tipo = (TipoConta) linha[2];
            BigDecimal valor = (BigDecimal) linha[3];
            BigDecimal[] valores = porMes.computeIfAbsent(mes, k -> new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO});
            if (tipo == TipoConta.RECEBER) valores[0] = valores[0].add(valor);
            else valores[1] = valores[1].add(valor);
        }
        return porMes.entrySet().stream()
                .map(e -> new MesFluxo(e.getKey().toString(), e.getValue()[0], e.getValue()[1],
                        e.getValue()[0].subtract(e.getValue()[1])))
                .toList();
    }

    @Transactional(readOnly = true)
    public InadimplenciaResponse inadimplencia() {
        List<ContaFinanceira> vencidas = contas.findByTipoAndStatusAndVencimentoBeforeOrderByVencimentoAsc(
                TipoConta.RECEBER, StatusConta.ABERTA, hoje());
        BigDecimal total = vencidas.stream().map(ContaFinanceira::getValor).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new InadimplenciaResponse(total, vencidas.size(),
                vencidas.stream().map(this::paraResponse).toList());
    }

    @Transactional(readOnly = true)
    public List<ContaResponse> contasVencendo(int dias) {
        return contas.findByStatusAndVencimentoBetweenOrderByVencimentoAsc(
                        StatusConta.ABERTA, hoje(), hoje().plusDays(dias))
                .stream().map(this::paraResponse).toList();
    }

    public ContaResponse paraResponse(ContaFinanceira c) {
        StatusConta efetivo = c.statusEfetivo(hoje());
        Long diasAtraso = efetivo == StatusConta.VENCIDA ? ChronoUnit.DAYS.between(c.getVencimento(), hoje()) : null;
        return new ContaResponse(c.getId(), c.getTipo(), c.getDescricao(), c.getValor(), c.getVencimento(),
                efetivo, c.getPagoEm(), c.getFormaPagamento(), c.getOrigemTipo(), c.getOrigemId(),
                c.getParcelaNumero(), c.getTotalParcelas(), diasAtraso);
    }
}
