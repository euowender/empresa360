import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, clearSession, getSavedUser, getToken, saveSession, setOnUnauthorized } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => (getToken() ? getSavedUser() : null));
  const [carregando, setCarregando] = useState(Boolean(getToken()));

  const logout = useCallback(() => {
    clearSession();
    setUsuario(null);
  }, []);

  useEffect(() => {
    setOnUnauthorized(() => setUsuario(null));
    return () => setOnUnauthorized(null);
  }, []);

  // Ao abrir o app com token salvo, confirma a sessão em /auth/eu.
  useEffect(() => {
    if (!getToken()) {
      setCarregando(false);
      return;
    }
    let ativo = true;
    api
      .get('/auth/eu')
      .then((eu) => {
        if (!ativo) return;
        setUsuario(eu);
        saveSession(getToken(), eu);
      })
      .catch(() => {
        if (ativo) setUsuario(null);
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, []);

  const login = useCallback(async (email, senha) => {
    const resp = await api.post('/auth/login', { email, senha });
    saveSession(resp.token, resp.usuario);
    setUsuario(resp.usuario);
    return resp.usuario;
  }, []);

  const value = useMemo(
    () => ({ usuario, papel: usuario?.papel || null, carregando, login, logout }),
    [usuario, carregando, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>.');
  return ctx;
}
