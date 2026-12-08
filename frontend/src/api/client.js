// Cliente HTTP da API do Empresa360.
// Contrato: ~/workspace/github-portfolio/empresa360/CONTRATO-API.md
// Base em dev: /api (proxy do Vite → http://localhost:8080).
// Em produção: variável VITE_API_URL (ex.: https://api.exemplo.com/api).
// Modo de demonstração (VITE_DEMO_MODE=1, build do GitHub Pages): as chamadas
// vão para a camada mock em memória (src/demo/demoApi.js) em vez da rede.

import { isDemoMode } from '../demo/demoMode.js';

const BASE = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

export const TOKEN_KEY = 'empresa360_token';
export const USER_KEY = 'empresa360_usuario';

let onUnauthorized = null;

/** Registra o callback chamado quando a API responde 401 (sessão expirada). */
export function setOnUnauthorized(handler) {
  onUnauthorized = handler;
}

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveSession(token, usuario) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(usuario));
}

export function getSavedUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

/** Erro de API já traduzido para exibição amigável (ProblemDetail RFC 7807). */
export class ApiError extends Error {
  constructor(status, message, fieldErrors = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

function extractFieldErrors(body) {
  if (!body || typeof body !== 'object') return [];
  const candidates = body.errors || body.campos || body.violations || body.fieldErrors;
  if (!Array.isArray(candidates)) return [];
  return candidates.map((e) => {
    if (typeof e === 'string') return { campo: null, mensagem: e };
    return {
      campo: e.campo || e.field || e.nome || null,
      mensagem: e.mensagem || e.message || e.defaultMessage || 'Valor inválido',
    };
  });
}

function friendlyMessage(status, body) {
  if (body && typeof body === 'object') {
    if (body.detail) return body.detail;
    if (body.title) return body.title;
    if (body.message) return body.message;
  }
  switch (status) {
    case 400:
      return 'Dados inválidos. Revise o formulário e tente de novo.';
    case 401:
      return 'Sessão expirada ou credenciais inválidas. Faça login novamente.';
    case 403:
      return 'Você não tem permissão para esta ação.';
    case 404:
      return 'Registro não encontrado.';
    case 409:
      return 'Conflito: a operação não é permitida no estado atual do registro.';
    case 422:
      return 'Não foi possível processar: verifique as regras do formulário.';
    default:
      return status >= 500
        ? 'Erro no servidor. Tente novamente em instantes.'
        : 'Algo deu errado. Tente novamente.';
  }
}

async function request(method, path, body) {
  if (isDemoMode()) {
    const { demoRequest } = await import('../demo/demoApi.js');
    try {
      return await demoRequest(method, path, body, getToken());
    } catch (e) {
      if (e?.status === 401) {
        clearSession();
        if (onUnauthorized) onUnauthorized();
      }
      throw e;
    }
  }

  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Não foi possível falar com o servidor. Verifique sua conexão e se o backend está no ar.');
  }

  if (response.status === 401) {
    clearSession();
    if (onUnauthorized) onUnauthorized();
  }

  if (response.status === 204) return null;

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    throw new ApiError(response.status, friendlyMessage(response.status, data), extractFieldErrors(data));
  }
  return data;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
  delete: (path) => request('DELETE', path),
};

/** Monta query string ignorando valores vazios/nulos. */
export function qs(params = {}) {
  const usp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') usp.set(k, String(v));
  });
  const s = usp.toString();
  return s ? `?${s}` : '';
}
