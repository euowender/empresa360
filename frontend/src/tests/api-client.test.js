import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, clearSession, getToken, qs, saveSession, setOnUnauthorized } from '../api/client.js';

function mockResponse({ status = 200, body = null } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => (body === null ? '' : JSON.stringify(body)),
  };
}

describe('cliente de API', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });
  afterEach(() => setOnUnauthorized(null));

  it('GET de sucesso retorna o JSON e envia o Bearer token', async () => {
    saveSession('tok123', { id: 1, nome: 'Admin', papel: 'ADMIN' });
    const fetchMock = vi.fn(async () => mockResponse({ body: { vendasMes: 100 } }));
    vi.stubGlobal('fetch', fetchMock);

    const data = await api.get('/dashboard/resumo');
    expect(data).toEqual({ vendasMes: 100 });
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/dashboard/resumo');
    expect(opts.headers.Authorization).toBe('Bearer tok123');
  });

  it('POST envia corpo JSON', async () => {
    const fetchMock = vi.fn(async () => mockResponse({ status: 201, body: { id: 7 } }));
    vi.stubGlobal('fetch', fetchMock);
    const data = await api.post('/clientes', { nome: 'Maria' });
    expect(data).toEqual({ id: 7 });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ nome: 'Maria' });
  });

  it('401 limpa a sessão e dispara o callback de logout', async () => {
    saveSession('tok123', { id: 1, papel: 'ADMIN' });
    const onUnauthorized = vi.fn();
    setOnUnauthorized(onUnauthorized);
    vi.stubGlobal('fetch', vi.fn(async () => mockResponse({ status: 401, body: { title: 'Unauthorized' } })));

    await expect(api.get('/auth/eu')).rejects.toBeInstanceOf(ApiError);
    expect(getToken()).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('erro ProblemDetail expõe detail e erros de campo', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        mockResponse({
          status: 422,
          body: {
            title: 'Unprocessable Entity',
            detail: 'Desconto acima do permitido para o seu perfil.',
            errors: [{ campo: 'descontoPercentual', mensagem: 'máximo 10%' }],
          },
        }),
      ),
    );
    try {
      await api.post('/pedidos', {});
      expect.unreachable();
    } catch (e) {
      expect(e.status).toBe(422);
      expect(e.message).toContain('Desconto acima do permitido');
      expect(e.fieldErrors).toEqual([{ campo: 'descontoPercentual', mensagem: 'máximo 10%' }]);
    }
  });

  it('409 sem detail ganha mensagem amigável de conflito', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => mockResponse({ status: 409, body: {} })));
    await expect(api.post('/pedidos/1/confirmar')).rejects.toMatchObject({ status: 409 });
    try {
      await api.post('/pedidos/1/confirmar');
    } catch (e) {
      expect(e.message).toContain('Conflito');
    }
  });

  it('falha de rede vira ApiError com status 0', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network'); }));
    await expect(api.get('/clientes')).rejects.toMatchObject({ status: 0 });
  });

  it('204 retorna null', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => mockResponse({ status: 204 })));
    await expect(api.delete('/clientes/1')).resolves.toBeNull();
  });

  it('qs ignora valores vazios', () => {
    expect(qs({ busca: '', page: 0, status: 'ABERTA' })).toBe('?page=0&status=ABERTA');
    expect(qs({})).toBe('');
  });

  it('clearSession remove token e usuário', () => {
    saveSession('t', { id: 1 });
    clearSession();
    expect(getToken()).toBeNull();
    expect(localStorage.getItem('empresa360_usuario')).toBeNull();
  });
});
