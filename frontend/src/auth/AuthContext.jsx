import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, clearSession, getSavedUser, getToken, saveSession, setOnUnauthorized } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => (getToken() ? getSavedUser() : null));
  const [carregando, setCarregando] = useState(Boolean(getToken()));
  // Desafio de verificação em duas etapas: fica só em memória (nunca em
  // localStorage) e é descartado ao concluir o login ou sair.
  const [desafio2fa, setDesafio2fa] = useState(null);

  const logout = useCallback(() => {
    clearSession();
    setUsuario(null);
    setDesafio2fa(null);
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

  const concluirSessao = useCallback((resp) => {
    saveSession(resp.token, resp.usuario);
    setUsuario(resp.usuario);
    setDesafio2fa(null);
    return resp.usuario;
  }, []);

  /**
   * Etapa 1 do login (e-mail/senha). Retorna a resposta da API: quando o
   * segundo fator é exigido, guarda o desafio em memória e a tela decide o
   * próximo passo (configurar ou verificar o código).
   */
  const login = useCallback(
    async (email, senha) => {
      const resp = await api.post('/auth/login', { email, senha });
      if (resp.token) return concluirSessao(resp);
      setDesafio2fa(resp.desafioToken);
      return resp;
    },
    [concluirSessao],
  );

  /** Cadastro de conta nova; a resposta já traz o desafio para configurar o 2FA. */
  const registrar = useCallback(async (nome, email, senha) => {
    const resp = await api.post('/auth/registro', { nome, email, senha });
    setDesafio2fa(resp.desafioToken);
    return resp;
  }, []);

  /** Pede um novo secret TOTP para o desafio atual (retorna secret + otpauthUrl). */
  const configurar2fa = useCallback(async () => {
    return api.post('/auth/2fa/configurar', { desafioToken: desafio2fa });
  }, [desafio2fa]);

  /** Confirma o código, ativa o 2FA e conclui a sessão. */
  const ativar2fa = useCallback(
    async (codigo) => {
      const resp = await api.post('/auth/2fa/ativar', { desafioToken: desafio2fa, codigo });
      return concluirSessao(resp);
    },
    [desafio2fa, concluirSessao],
  );

  /** Verifica o código de quem já tem o 2FA ativo e conclui a sessão. */
  const verificar2fa = useCallback(
    async (codigo) => {
      const resp = await api.post('/auth/2fa/verificar', { desafioToken: desafio2fa, codigo });
      return concluirSessao(resp);
    },
    [desafio2fa, concluirSessao],
  );

  const value = useMemo(
    () => ({
      usuario,
      papel: usuario?.papel || null,
      carregando,
      desafio2fa,
      login,
      registrar,
      configurar2fa,
      ativar2fa,
      verificar2fa,
      logout,
    }),
    [usuario, carregando, desafio2fa, login, registrar, configurar2fa, ativar2fa, verificar2fa, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>.');
  return ctx;
}
