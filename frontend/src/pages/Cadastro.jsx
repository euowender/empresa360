import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { isValidEmail } from '../utils/validators.js';
import { ErrorAlert, Field } from '../components/ui.jsx';
import { DemoBanner } from '../components/DemoBanner.jsx';
import { isDemoMode } from '../demo/demoMode.js';

export function Cadastro() {
  const { usuario, registrar } = useAuth();
  const navigate = useNavigate();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erro, setErro] = useState(null);
  const [errosCampo, setErrosCampo] = useState({});
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to="/" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const campos = {};
    if (nome.trim().length < 2) campos.nome = 'Informe seu nome.';
    if (!isValidEmail(email)) campos.email = 'Informe um e-mail válido.';
    if (senha.length < 8) campos.senha = 'A senha deve ter ao menos 8 caracteres.';
    if (confirmacao !== senha) campos.confirmacao = 'As senhas não conferem.';
    setErrosCampo(campos);
    if (Object.keys(campos).length) return;

    setEnviando(true);
    setErro(null);
    try {
      await registrar(nome.trim(), email.trim(), senha);
      navigate('/configurar-2fa', { replace: true });
    } catch (err) {
      if (err.status === 409) {
        setErrosCampo({ email: 'Já existe uma conta com este e-mail.' });
      } else {
        setErro(err);
      }
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="login-page">
      <form className="card login-card" onSubmit={handleSubmit} noValidate>
        <div className="brand brand-login">
          <span className="brand-mark">360</span>
          <div>
            <strong>Empresa360</strong>
            <small>Gestão empresarial</small>
          </div>
        </div>
        <h1>Criar conta</h1>
        <p className="page-subtitle">
          Cadastre-se para começar. Em seguida, você configura a verificação em duas etapas.
        </p>
        <DemoBanner />
        {isDemoMode() && (
          <p className="demo-accounts-hint">
            Na demonstração, a conta nova existe só nesta sessão do navegador — nada é enviado a um servidor.
          </p>
        )}
        <ErrorAlert error={erro} />
        <Field label="Nome" error={errosCampo.nome}>
          <input
            type="text"
            name="nome"
            autoComplete="name"
            placeholder="Seu nome"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
        </Field>
        <Field label="E-mail" error={errosCampo.email}>
          <input
            type="email"
            name="email"
            autoComplete="email"
            placeholder="voce@empresa.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Senha" error={errosCampo.senha} hint="Mínimo de 8 caracteres.">
          <input
            type="password"
            name="senha"
            autoComplete="new-password"
            placeholder="Crie uma senha"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
        </Field>
        <Field label="Confirmar senha" error={errosCampo.confirmacao}>
          <input
            type="password"
            name="confirmacao"
            autoComplete="new-password"
            placeholder="Repita a senha"
            value={confirmacao}
            onChange={(e) => setConfirmacao(e.target.value)}
          />
        </Field>
        <button type="submit" className="btn btn-primary btn-block" disabled={enviando}>
          {enviando ? 'Criando conta…' : 'Criar conta'}
        </button>
        <p className="login-alt">
          Já tem conta? <Link to="/login">Entrar</Link>
        </p>
      </form>
    </div>
  );
}
