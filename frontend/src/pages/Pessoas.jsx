import { useState } from 'react';
import { api, qs } from '../api/client.js';
import { useApi, pageContent, pageMeta } from '../hooks/useApi.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { formatData, formatDocumento, maskDocumento } from '../utils/format.js';
import { maskCep, maskTelefone } from '../utils/masks.js';
import { csvFilename, exportCsv, fetchAllPages } from '../utils/csv.js';
import { sortParam, toggleSort } from '../utils/table.js';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts.js';
import { useToast } from '../components/Toast.jsx';
import { onlyDigits, validatePessoa } from '../utils/validators.js';
import { canWriteClientes, canWriteFornecedores } from '../utils/roles.js';
import {
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  ExportCsvButton,
  Field,
  PageHeader,
  Pagination,
  SkeletonRows,
  SortableTh,
  SuccessAlert,
} from '../components/ui.jsx';

const FORM_VAZIO = {
  nome: '',
  documento: '',
  tipoPessoa: 'FISICA',
  email: '',
  telefone: '',
  endereco: { logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '', cep: '' },
};

function PessoaForm({ inicial, onSave, onCancel, busy, erroServidor }) {
  const [form, setForm] = useState(() => ({
    ...FORM_VAZIO,
    ...inicial,
    documento: maskDocumento(inicial?.documento || ''),
    endereco: { ...FORM_VAZIO.endereco, ...(inicial?.endereco || {}) },
  }));
  const [erros, setErros] = useState({});

  const set = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));
  const setEnd = (campo, valor) => setForm((f) => ({ ...f, endereco: { ...f.endereco, [campo]: valor } }));

  const submit = (e) => {
    e.preventDefault();
    const v = validatePessoa(form);
    setErros(v);
    if (Object.keys(v).length) return;
    onSave({ ...form, documento: onlyDigits(form.documento) });
  };

  return (
    <form onSubmit={submit} noValidate>
      <ErrorAlert error={erroServidor} />
      <div className="form-grid">
        <Field label="Nome *" error={erros.nome}>
          <input value={form.nome} onChange={(e) => set('nome', e.target.value)} placeholder="Nome ou razão social" />
        </Field>
        <Field label="Tipo de pessoa">
          <select value={form.tipoPessoa} onChange={(e) => set('tipoPessoa', e.target.value)}>
            <option value="FISICA">Pessoa física</option>
            <option value="JURIDICA">Pessoa jurídica</option>
          </select>
        </Field>
        <Field label={form.tipoPessoa === 'JURIDICA' ? 'CNPJ *' : 'CPF *'} error={erros.documento}>
          <input
            value={form.documento}
            onChange={(e) => set('documento', maskDocumento(e.target.value))}
            placeholder={form.tipoPessoa === 'JURIDICA' ? '00.000.000/0000-00' : '000.000.000-00'}
            inputMode="numeric"
          />
        </Field>
        <Field label="E-mail" error={erros.email}>
          <input type="email" value={form.email || ''} onChange={(e) => set('email', e.target.value)} placeholder="contato@empresa.com" />
        </Field>
        <Field label="Telefone">
          <input value={maskTelefone(form.telefone || '')} onChange={(e) => set('telefone', maskTelefone(e.target.value))} placeholder="(11) 99999-9999" inputMode="tel" autoComplete="tel" />
        </Field>
      </div>
      <h3 style={{ margin: '10px 0' }}>Endereço</h3>
      <div className="form-grid">
        <Field label="Logradouro">
          <input value={form.endereco.logradouro} onChange={(e) => setEnd('logradouro', e.target.value)} />
        </Field>
        <Field label="Número">
          <input value={form.endereco.numero} onChange={(e) => setEnd('numero', e.target.value)} />
        </Field>
        <Field label="Complemento">
          <input value={form.endereco.complemento} onChange={(e) => setEnd('complemento', e.target.value)} />
        </Field>
        <Field label="Bairro">
          <input value={form.endereco.bairro} onChange={(e) => setEnd('bairro', e.target.value)} />
        </Field>
        <Field label="Cidade">
          <input value={form.endereco.cidade} onChange={(e) => setEnd('cidade', e.target.value)} />
        </Field>
        <Field label="UF">
          <input value={form.endereco.uf} maxLength={2} onChange={(e) => setEnd('uf', e.target.value.toUpperCase())} placeholder="SP" />
        </Field>
        <Field label="CEP">
          <input value={maskCep(form.endereco.cep)} onChange={(e) => setEnd('cep', maskCep(e.target.value))} placeholder="00000-000" inputMode="numeric" autoComplete="postal-code" />
        </Field>
      </div>
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Salvando…' : 'Salvar'}
        </button>
      </div>
    </form>
  );
}

function PessoasPage({ recurso, titulo, singular, canWrite }) {
  const { papel } = useAuth();
  const { toastSucesso, toastErro } = useToast();
  const [busca, setBusca] = useState('');
  const buscaAplicada = useDebouncedValue(busca.trim(), 350);
  const [sort, setSort] = useState({ chave: 'nome', dir: 'asc' });
  const [page, setPage] = useState(0);
  const [exportando, setExportando] = useState(false);
  const [editando, setEditando] = useState(null); // null | {} novo | pessoa
  const [inativando, setInativando] = useState(null);
  const [busy, setBusy] = useState(false);
  const [erroAcao, setErroAcao] = useState(null);
  const [sucesso, setSucesso] = useState(null);

  const { data, loading, error, reload } = useApi(
    `/${recurso}${qs({ busca: buscaAplicada, page, size: 10, sort: sortParam(sort, 'nome,asc') })}`,
  );
  const lista = pageContent(data);
  const meta = pageMeta(data);
  const podeEscrever = canWrite(papel);

  useKeyboardShortcuts({
    onNew: podeEscrever && !editando ? () => { setEditando({}); setSucesso(null); } : undefined,
  });

  const aoOrdenar = (chave) => {
    setSort((atual) => toggleSort(atual, chave));
    setPage(0);
  };

  const exportar = async () => {
    setExportando(true);
    try {
      const todos = await fetchAllPages(
        (pg, size) => `/${recurso}${qs({ busca: buscaAplicada, page: pg, size, sort: sortParam(sort, 'nome,asc') })}`,
        (path) => api.get(path),
      );
      const n = exportCsv(csvFilename(recurso), [
        { header: 'Nome', value: 'nome' },
        { header: 'Documento', value: (p) => formatDocumento(p.documento) },
        { header: 'Tipo', value: (p) => (p.tipoPessoa === 'JURIDICA' ? 'Jurídica' : 'Física') },
        { header: 'E-mail', value: 'email' },
        { header: 'Telefone', value: (p) => maskTelefone(p.telefone || '') },
        { header: 'Cidade', value: (p) => p.endereco?.cidade || '' },
        { header: 'UF', value: (p) => p.endereco?.uf || '' },
        { header: 'Situação', value: (p) => (p.ativo === false ? 'Inativo' : 'Ativo') },
        { header: 'Cadastro', value: (p) => formatData(p.criadoEm) },
      ], todos);
      toastSucesso(`${n} registro(s) exportado(s) para CSV.`);
    } catch (e) {
      toastErro(e.message || 'Não foi possível exportar o CSV.');
    } finally {
      setExportando(false);
    }
  };

  const salvar = async (payload) => {
    setBusy(true);
    setErroAcao(null);
    try {
      if (editando?.id) await api.put(`/${recurso}/${editando.id}`, payload);
      else await api.post(`/${recurso}`, payload);
      setEditando(null);
      const msg = editando?.id ? `${singular} atualizado com sucesso.` : `${singular} criado com sucesso.`;
      setSucesso(msg);
      toastSucesso(msg);
      reload();
    } catch (e) {
      setErroAcao(e);
    } finally {
      setBusy(false);
    }
  };

  const inativar = async () => {
    setBusy(true);
    try {
      await api.delete(`/${recurso}/${inativando.id}`);
      setInativando(null);
      setSucesso(`${singular} inativado.`);
      toastSucesso(`${singular} inativado.`);
      reload();
    } catch (e) {
      setErroAcao(e);
      setInativando(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title={titulo}
        subtitle={`Cadastro de ${titulo.toLowerCase()} da empresa.`}
        actions={
          !editando ? (
            <>
              <ExportCsvButton onExport={exportar} busy={exportando} />
              {podeEscrever && (
                <button type="button" className="btn btn-primary" onClick={() => { setEditando({}); setSucesso(null); }}>
                  + Novo {singular.toLowerCase()}
                </button>
              )}
            </>
          ) : null
        }
      />
      <SuccessAlert message={sucesso} />
      {!editando && <ErrorAlert error={erroAcao} />}

      {editando ? (
        <div className="card">
          <h2>{editando.id ? `Editar ${singular.toLowerCase()}` : `Novo ${singular.toLowerCase()}`}</h2>
          <PessoaForm inicial={editando} onSave={salvar} onCancel={() => setEditando(null)} busy={busy} erroServidor={erroAcao} />
        </div>
      ) : (
        <div className="card">
          <div className="toolbar">
            <Field label="Buscar por nome ou documento">
              <input
                data-search-input
                value={busca}
                onChange={(e) => { setBusca(e.target.value); setPage(0); }}
                placeholder="Digite para buscar… (atalho: /)"
                aria-label={`Buscar ${titulo.toLowerCase()} por nome ou documento`}
              />
            </Field>
          </div>
          <p className="shortcut-hint">Atalhos: <kbd>/</kbd> busca · <kbd>n</kbd> novo registro</p>

          <ErrorAlert error={error} onRetry={reload} />
          {loading ? (
            <SkeletonRows />
          ) : lista.length === 0 ? (
            <EmptyState message={`Nenhum ${singular.toLowerCase()} encontrado.`} />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <SortableTh label="Nome" chave="nome" sort={sort} onSort={aoOrdenar} />
                    <th>Documento</th>
                    <th>Contato</th>
                    <th>Cidade/UF</th>
                    <th>Situação</th>
                    <SortableTh label="Cadastro" chave="criadoEm" sort={sort} onSort={aoOrdenar} />
                    {podeEscrever && <th>Ações</th>}
                  </tr>
                </thead>
                <tbody>
                  {lista.map((p) => (
                    <tr key={p.id}>
                      <td>{p.nome}</td>
                      <td>{formatDocumento(p.documento)}</td>
                      <td>{p.email || p.telefone || '—'}</td>
                      <td>{p.endereco?.cidade ? `${p.endereco.cidade}/${p.endereco.uf || ''}` : '—'}</td>
                      <td>{p.ativo === false ? <span className="badge badge-danger">Inativo</span> : <span className="badge badge-success">Ativo</span>}</td>
                      <td>{formatData(p.criadoEm)}</td>
                      {podeEscrever && (
                        <td>
                          <div className="row-actions">
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEditando(p); setErroAcao(null); }}>
                              Editar
                            </button>
                            {p.ativo !== false && (
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setInativando(p)}>
                                Inativar
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={page} totalPages={meta.totalPages} totalElements={meta.totalElements} onChange={setPage} />
        </div>
      )}

      {inativando && (
        <ConfirmDialog
          title={`Inativar ${singular.toLowerCase()}`}
          message={`Tem certeza? "${inativando.nome}" será inativado (o histórico é mantido).`}
          confirmLabel="Inativar"
          busy={busy}
          onConfirm={inativar}
          onCancel={() => setInativando(null)}
        />
      )}
    </>
  );
}

export function Clientes() {
  return <PessoasPage recurso="clientes" titulo="Clientes" singular="Cliente" canWrite={canWriteClientes} />;
}

export function Fornecedores() {
  return <PessoasPage recurso="fornecedores" titulo="Fornecedores" singular="Fornecedor" canWrite={canWriteFornecedores} />;
}
