import { useState } from 'react';
import { api, qs } from '../api/client.js';
import { useApi, pageContent, pageMeta } from '../hooks/useApi.js';
import { formatDataHora, PAPEL_LABELS } from '../utils/format.js';
import { isValidEmail } from '../utils/validators.js';
import { PAPEIS } from '../utils/roles.js';
import {
  EmptyState,
  ErrorAlert,
  Field,
  PageHeader,
  Pagination,
  SkeletonRows,
  SuccessAlert,
} from '../components/ui.jsx';

function UsuarioForm({ inicial, onSave, onCancel, busy, erroServidor }) {
  const [form, setForm] = useState({ nome: '', email: '', papel: 'VENDEDOR', ...inicial, senha: '' });
  const [erros, setErros] = useState({});
  const set = (c, v) => setForm((f) => ({ ...f, [c]: v }));

  const submit = (e) => {
    e.preventDefault();
    const v = {};
    if (!form.nome.trim()) v.nome = 'Informe o nome.';
    if (!isValidEmail(form.email)) v.email = 'Informe um e-mail válido.';
    if (!inicial?.id && form.senha.length < 6) v.senha = 'A senha deve ter pelo menos 6 caracteres.';
    if (inicial?.id && form.senha && form.senha.length < 6) v.senha = 'A nova senha deve ter pelo menos 6 caracteres.';
    setErros(v);
    if (Object.keys(v).length) return;
    const payload = { nome: form.nome.trim(), email: form.email.trim(), papel: form.papel };
    if (form.senha) payload.senha = form.senha;
    onSave(payload);
  };

  return (
    <form onSubmit={submit} noValidate>
      <ErrorAlert error={erroServidor} />
      <div className="form-grid">
        <Field label="Nome *" error={erros.nome}>
          <input value={form.nome} onChange={(e) => set('nome', e.target.value)} />
        </Field>
        <Field label="E-mail *" error={erros.email}>
          <input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
        </Field>
        <Field label={inicial?.id ? 'Nova senha (opcional)' : 'Senha *'} error={erros.senha} hint={inicial?.id ? 'Deixe em branco para manter a atual.' : undefined}>
          <input type="password" value={form.senha} onChange={(e) => set('senha', e.target.value)} autoComplete="new-password" />
        </Field>
        <Field label="Papel">
          <select value={form.papel} onChange={(e) => set('papel', e.target.value)}>
            {PAPEIS.map((p) => (
              <option key={p} value={p}>
                {PAPEL_LABELS[p]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Salvando…' : 'Salvar usuário'}
        </button>
      </div>
    </form>
  );
}

export function Usuarios() {
  const [page, setPage] = useState(0);
  const [editando, setEditando] = useState(null);
  const [busy, setBusy] = useState(false);
  const [erroAcao, setErroAcao] = useState(null);
  const [sucesso, setSucesso] = useState(null);
  const { data, loading, error, reload } = useApi(`/usuarios${qs({ page, size: 10, sort: 'nome,asc' })}`);
  const lista = pageContent(data);
  const meta = pageMeta(data);

  const salvar = async (payload) => {
    setBusy(true);
    setErroAcao(null);
    try {
      if (editando?.id) await api.put(`/usuarios/${editando.id}`, payload);
      else await api.post('/usuarios', payload);
      setEditando(null);
      setSucesso('Usuário salvo com sucesso.');
      reload();
    } catch (e) {
      setErroAcao(e);
    } finally {
      setBusy(false);
    }
  };

  const alternarAtivo = async (u) => {
    setErroAcao(null);
    try {
      await api.patch(`/usuarios/${u.id}/ativo`, { ativo: u.ativo === false });
      setSucesso(u.ativo === false ? 'Usuário reativado.' : 'Usuário desativado.');
      reload();
    } catch (e) {
      setErroAcao(e);
    }
  };

  return (
    <>
      <PageHeader
        title="Usuários"
        subtitle="Contas de acesso e papéis (somente administradores)."
        actions={
          !editando ? (
            <button type="button" className="btn btn-primary" onClick={() => { setEditando({}); setSucesso(null); }}>
              + Novo usuário
            </button>
          ) : null
        }
      />
      <SuccessAlert message={sucesso} />
      {!editando && <ErrorAlert error={erroAcao} />}
      {editando ? (
        <div className="card">
          <h2>{editando.id ? 'Editar usuário' : 'Novo usuário'}</h2>
          <UsuarioForm inicial={editando} onSave={salvar} onCancel={() => setEditando(null)} busy={busy} erroServidor={erroAcao} />
        </div>
      ) : (
        <div className="card">
          <ErrorAlert error={error} onRetry={reload} />
          {loading ? (
            <SkeletonRows />
          ) : lista.length === 0 ? (
            <EmptyState message="Nenhum usuário encontrado." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>E-mail</th>
                    <th>Papel</th>
                    <th>Situação</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {lista.map((u) => (
                    <tr key={u.id}>
                      <td>{u.nome}</td>
                      <td>{u.email}</td>
                      <td>{PAPEL_LABELS[u.papel] || u.papel}</td>
                      <td>{u.ativo === false ? <span className="badge badge-danger">Inativo</span> : <span className="badge badge-success">Ativo</span>}</td>
                      <td>
                        <div className="row-actions">
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEditando(u); setErroAcao(null); }}>
                            Editar
                          </button>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => alternarAtivo(u)}>
                            {u.ativo === false ? 'Reativar' : 'Desativar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={page} totalPages={meta.totalPages} totalElements={meta.totalElements} onChange={setPage} />
        </div>
      )}
    </>
  );
}

export function Auditoria() {
  const [entidade, setEntidade] = useState('');
  const [entidadeId, setEntidadeId] = useState('');
  const [aplicado, setAplicado] = useState({ entidade: '', entidadeId: '' });
  const [page, setPage] = useState(0);
  const { data, loading, error, reload } = useApi(
    `/auditoria${qs({ entidade: aplicado.entidade, entidadeId: aplicado.entidadeId, page, size: 15, sort: 'em,desc' })}`,
  );
  const lista = pageContent(data);
  const meta = pageMeta(data);

  return (
    <>
      <PageHeader title="Auditoria" subtitle="Registro de ações realizadas no sistema (somente administradores)." />
      <div className="card">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(0);
            setAplicado({ entidade: entidade.trim(), entidadeId: entidadeId.trim() });
          }}
        >
          <Field label="Entidade">
            <input value={entidade} onChange={(e) => setEntidade(e.target.value)} placeholder="Ex.: PEDIDO, PRODUTO" />
          </Field>
          <Field label="ID da entidade">
            <input value={entidadeId} onChange={(e) => setEntidadeId(e.target.value)} placeholder="Opcional" />
          </Field>
          <button type="submit" className="btn btn-primary">
            Filtrar
          </button>
        </form>
        <ErrorAlert error={error} onRetry={reload} />
        {loading ? (
          <SkeletonRows />
        ) : lista.length === 0 ? (
          <EmptyState message="Nenhum registro de auditoria encontrado." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Quando</th>
                  <th>Entidade</th>
                  <th>ID</th>
                  <th>Ação</th>
                  <th>Detalhe</th>
                  <th>Usuário</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((a, i) => (
                  <tr key={a.id ?? i}>
                    <td>{formatDataHora(a.em)}</td>
                    <td>{a.entidade}</td>
                    <td>{a.entidadeId}</td>
                    <td>{a.acao}</td>
                    <td>{a.detalhe || '—'}</td>
                    <td>{a.usuario || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} totalPages={meta.totalPages} totalElements={meta.totalElements} onChange={setPage} />
      </div>
    </>
  );
}
