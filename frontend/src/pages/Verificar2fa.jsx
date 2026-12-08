import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { ErrorAlert, Field } from '../components/ui.jsx';
import { Demo2faNotice, DemoBanner } from '../components/DemoBanner.jsx';

export function Verificar2fa() {
  const { usuario, desafio2fa, verificar2fa, logout } = useAuth();
  const navigate = useNavigate();
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState(null);
  const [erroCodigo, setErroCodigo] = useState(null);
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to="/" replace />;
  if (!desafio2fa) return <Navigate to="/login" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(codigo)) {
      setErroCodigo('Informe o código de 6 dígitos do aplicativo autenticador.');
      return;
    }
    setEnviando(true);
    setErro(null);
    setErroCodigo(null);
    try {
      await verificar2fa(codigo);
      navigate('/', { replace: true });
    } catch (err) {
      if (err.status === 401) {
        setErroCodigo('Código incorreto ou expirado. Confira o código atual e tente de novo.');
      } else if (err.status === 429) {
        setErro({ message: 'Muitas tentativas incorretas. Faça login novamente para tentar outra vez.' });
      } else {
        setErro(err);
      }
    } finally {
      setEnviando(false);
    }
  };

  const voltar = () => {
    logout();
    navigate('/login', { replace: true });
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
        <h1>Confirme seu acesso</h1>
        <p className="page-subtitle">
          Digite o código de 6 dígitos do seu aplicativo autenticador para concluir o login.
        </p>
        <DemoBanner />
        <Demo2faNotice />
        <ErrorAlert error={erro} />
        <Field label="Código de verificação" error={erroCodigo}>
          <input
            type="text"
            name="codigo"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            maxLength={6}
            autoFocus
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
          />
        </Field>
        <button type="submit" className="btn btn-primary btn-block" disabled={enviando}>
          {enviando ? 'Verificando…' : 'Verificar e entrar'}
        </button>
        <p className="login-alt">
          <button type="button" className="btn btn-ghost btn-sm" onClick={voltar}>
            Voltar ao login
          </button>
        </p>
      </form>
    </div>
  );
}
