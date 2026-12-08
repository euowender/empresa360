import { statusLabel } from '../utils/format.js';

export function Spinner({ label = 'Carregando…' }) {
  return (
    <div className="spinner-wrap" role="status" aria-label={label}>
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function SkeletonRows({ rows = 5 }) {
  return (
    <div aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton-row" />
      ))}
    </div>
  );
}

export function ErrorAlert({ error, onRetry }) {
  if (!error) return null;
  const fieldErrors = error.fieldErrors || [];
  return (
    <div className="alert alert-error" role="alert">
      <strong>Ops!</strong> {error.message}
      {fieldErrors.length > 0 && (
        <ul className="field-errors">
          {fieldErrors.map((f, i) => (
            <li key={i}>
              {f.campo ? <strong>{f.campo}: </strong> : null}
              {f.mensagem}
            </li>
          ))}
        </ul>
      )}
      {onRetry && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>
          Tentar de novo
        </button>
      )}
    </div>
  );
}

export function SuccessAlert({ message }) {
  if (!message) return null;
  return (
    <div className="alert alert-success" role="status">
      {message}
    </div>
  );
}

export function EmptyState({ message = 'Nenhum registro encontrado.' }) {
  return <div className="empty-state">{message}</div>;
}

export function StatusBadge({ status }) {
  const tone = {
    RASCUNHO: 'neutral',
    CONFIRMADO: 'info',
    FATURADO: 'warning',
    ENTREGUE: 'success',
    CANCELADO: 'danger',
    ENVIADA: 'info',
    RECEBIDA: 'success',
    CANCELADA: 'danger',
    ABERTA: 'warning',
    VENCIDA: 'danger',
    PAGA: 'success',
    ENTRADA: 'success',
    SAIDA: 'warning',
    AJUSTE: 'info',
  }[status] || 'neutral';
  return <span className={`badge badge-${tone}`}>{statusLabel(status)}</span>;
}

export function Pagination({ page, totalPages, totalElements, onChange }) {
  if (totalPages <= 1) {
    return totalElements != null ? <p className="pagination-info">{totalElements} registro(s)</p> : null;
  }
  return (
    <div className="pagination">
      <button type="button" className="btn btn-ghost btn-sm" disabled={page <= 0} onClick={() => onChange(page - 1)}>
        ← Anterior
      </button>
      <span>
        Página {page + 1} de {totalPages}
        {totalElements != null ? ` · ${totalElements} registro(s)` : ''}
      </span>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        disabled={page >= totalPages - 1}
        onClick={() => onChange(page + 1)}
      >
        Próxima →
      </button>
    </div>
  );
}

export function Field({ label, error, children, hint }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && (
        <span className="field-error" role="alert">
          {error}
        </span>
      )}
    </label>
  );
}

export function Modal({ title, onClose, children }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{title}</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel = 'Confirmar', busy, onConfirm, onCancel }) {
  return (
    <Modal title={title} onClose={onCancel}>
      <p>{message}</p>
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
          Voltar
        </button>
        <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>
          {busy ? 'Processando…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

/** Cabeçalho de coluna ordenável (clique alterna asc/desc; aria-sort para leitores de tela). */
export function SortableTh({ label, chave, sort, onSort, className }) {
  const ativa = sort?.chave === chave;
  const ariaSort = ativa ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined;
  return (
    <th className={className} aria-sort={ariaSort}>
      <button
        type="button"
        className="th-sort"
        onClick={() => onSort(chave)}
        aria-label={`Ordenar por ${label}${ativa ? (sort.dir === 'asc' ? ' (crescente)' : ' (decrescente)') : ''}`}
      >
        {label}
        <span aria-hidden="true">{ativa ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ' ↕'}</span>
      </button>
    </th>
  );
}

/** Botão padrão de exportação CSV. */
export function ExportCsvButton({ onExport, busy, disabled }) {
  return (
    <button type="button" className="btn btn-ghost" onClick={onExport} disabled={busy || disabled} aria-label="Exportar lista atual para CSV">
      {busy ? 'Exportando…' : '⬇ Exportar CSV'}
    </button>
  );
}

/** Seletor de período (7/30/90 dias) usado no dashboard e relatórios. */
export function PeriodoSelector({ dias, onChange, opcoes = [7, 30, 90] }) {
  return (
    <div className="periodo-selector" role="group" aria-label="Período">
      {opcoes.map((d) => (
        <button
          key={d}
          type="button"
          className={`btn btn-sm ${dias === d ? 'btn-primary' : 'btn-ghost'}`}
          aria-pressed={dias === d}
          onClick={() => onChange(d)}
        >
          {d} dias
        </button>
      ))}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}
