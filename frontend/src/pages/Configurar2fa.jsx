import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { useAuth } from '../auth/AuthContext.jsx';
import { ErrorAlert, Field, Spinner } from '../components/ui.jsx';
import { Demo2faNotice, DemoBanner } from '../components/DemoBanner.jsx';

function formatarSecret(secret) {
  return (secret || '').replace(/(.{4})/g, '$1 ').trim();
}

export function Configurar2fa() {
  const { usuario, desafio2fa, configurar2fa, ativar2fa, logout } = useAuth();
  const navigate = useNavigate();
  const [dados, setDados] = useState(null);
  const [qr, setQr] = useState(null);
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState(null);
  const [erroCodigo, setErroCodigo] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const carregou = useRef(false);

  const carregar = useCallback(async () => {
    setErro(null);
    try {
      const resp = await configurar2fa();
      setDados(resp);
      setQr(await QRCode.toDataURL(resp.otpauthUrl, { width: 220, margin: 1 }));
    } catch (err) {
      setErro(err);
    }
  }, [configurar2fa]);

  useEffect(() => {
    if (!desafio2fa || carregou.current) return;
    carregou.current = true;
    carregar();
  }, [desafio2fa, carregar]);

  if (usuario) return <Navigate to="/" replace />;
  if (!desafio2fa) return <Navigate to="/login" replace />;

  const copiarSecret = async () => {
    try {
      await navigator.clipboard.writeText(dados.secret);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  };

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
      await ativar2fa(codigo);
      navigate('/', { replace: true });
    } catch (err) {
      if (err.status === 401) {
        setErroCodigo('Código incorreto. Confira o código atual do aplicativo e tente de novo.');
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
        <h1>Verificação em duas etapas</h1>
        <p className="page-subtitle">
          Proteja sua conta com um aplicativo autenticador (Google Authenticator, Authy ou similar).
        </p>
        <DemoBanner />
        <Demo2faNotice />
        <ErrorAlert error={erro} onRetry={dados ? undefined : carregar} />
        {!dados && !erro && <Spinner label="Gerando seu código de configuração…" />}
        {dados && (
          <>
            <ol className="steps-2fa">
              <li>Abra o aplicativo autenticador no celular.</li>
              <li>Escaneie o QR code abaixo (ou digite a chave manual).</li>
              <li>Digite o código de 6 dígitos gerado para ativar.</li>
            </ol>
            {qr && (
              <div className="qr-2fa">
                <img src={qr} alt="QR code para configurar a verificação em duas etapas" width="220" height="220" />
              </div>
            )}
            <Field label="Chave manual (se não puder escanear)">
              <div className="secret-row">
                <code className="secret-2fa">{formatarSecret(dados.secret)}</code>
                <button type="button" className="btn btn-ghost btn-sm" onClick={copiarSecret}>
                  {copiado ? 'Copiada' : 'Copiar'}
                </button>
              </div>
            </Field>
            <Field label="Código de 6 dígitos" error={erroCodigo}>
              <input
                type="text"
                name="codigo"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                maxLength={6}
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
              />
            </Field>
            <button type="submit" className="btn btn-primary btn-block" disabled={enviando}>
              {enviando ? 'Ativando…' : 'Ativar e entrar'}
            </button>
          </>
        )}
        <p className="login-alt">
          <button type="button" className="btn btn-ghost btn-sm" onClick={voltar}>
            Voltar ao login
          </button>
        </p>
      </form>
    </div>
  );
}
