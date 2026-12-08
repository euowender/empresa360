import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { isValidEmail } from '../utils/validators.js';
import { ErrorAlert, Field } from '../components/ui.jsx';

export function Login() {
  const { usuario, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState(null);
  const [errosCampo, setErrosCampo] = useState({});
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to="/" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const campos = {};
    if (!isValidEmail(email)) campos.email = 'Informe um e-mail válido.';
    if (!senha) campos.senha = 'Informe sua senha.';
    setErrosCampo(campos);
    if (Object.keys(campos).length) return;

    setEnviando(true);
    setErro(null);
    try {
      await login(email.trim(), senha);
      navigate('/', { replace: true });
    } catch (err) {
      setErro(
        err.status === 401
          ? { message: 'E-mail ou senha incorretos. Confira e tente de novo.' }
          : err,
      );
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
        <h1>Entrar</h1>
        <p className="page-subtitle">Acesse com o e-mail e a senha da sua conta.</p>
        <ErrorAlert error={erro} />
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
        <Field label="Senha" error={errosCampo.senha}>
          <input
            type="password"
            name="senha"
            autoComplete="current-password"
            placeholder="Sua senha"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
        </Field>
        <button type="submit" className="btn btn-primary btn-block" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
        <details className="login-demo">
          <summary>Contas de demonstração (ambiente dev)</summary>
          <ul>
            <li>admin@empresa360.local / admin123</li>
            <li>financeiro@empresa360.local / financ123</li>
            <li>vendedor@empresa360.local / venda123</li>
            <li>estoque@empresa360.local / estoque123</li>
          </ul>
        </details>
      </form>
    </div>
  );
}
