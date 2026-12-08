import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { canAccess } from '../utils/roles.js';
import { Spinner } from './ui.jsx';

/** Exige login e, opcionalmente, um dos papéis informados. */
export function ProtectedRoute({ roles, children }) {
  const { usuario, papel, carregando } = useAuth();
  if (carregando) return <Spinner label="Verificando sua sessão…" />;
  if (!usuario) return <Navigate to="/login" replace />;
  if (roles && !canAccess(papel, roles)) {
    return (
      <div className="card">
        <h1>Acesso restrito</h1>
        <p>Seu perfil não tem acesso a esta área. Se precisar, fale com um administrador.</p>
      </div>
    );
  }
  return children;
}
