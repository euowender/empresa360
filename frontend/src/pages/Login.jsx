import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { isValidEmail } from '../utils/validators.js';
import { ErrorAlert, Field } from '../components/ui.jsx';
import { DemoBanner } from '../components/DemoBanner.jsx';
import { DEMO_ACCOUNTS, isDemoMode } from '../demo/demoMode.js';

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
      const resp = await login(email.trim(), senha);
      if (resp?.requerConfigurar2fa) {
        navigate('/configurar-2fa', { replace: true });
      } else if (resp?.requer2fa) {
        navigate('/verificar-2fa', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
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
        <DemoBanner />
        {isDemoMode() && (
          <div className="demo-accounts">
            <p>
              <strong>Contas de demonstração</strong> — toque em uma para preencher:
            </p>
            <ul>
              {DEMO_ACCOUNTS.map((conta) => (
                <li key={conta.email}>
                  <button
                    type="button"
                    className="demo-account-btn"
                    onClick={() => {
                      setEmail(conta.email);
                      setSenha(conta.senha);
                      setErro(null);
                      setErrosCampo({});
                    }}
                  >
                    <span>{conta.rotulo}</span>
                    <code>
                      {conta.email} · {conta.senha}
                    </code>
                  </button>
                </li>
              ))}
            </ul>
            <p className="demo-accounts-hint">
              No primeiro acesso, o sistema pede a configuração da verificação em duas etapas — na
              demonstração, qualquer código de 6 dígitos é aceito. Ou crie uma conta nova abaixo.
            </p>
          </div>
        )}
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
        <p className="login-alt">
          Ainda não tem conta? <Link to="/cadastro">Criar conta</Link>
        </p>
      </form>
    </div>
  );
}
