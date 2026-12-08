import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';

/**
 * Busca dados da API com estados de carregamento/erro e função de recarregar.
 * `path` pode ser null para adiar a busca.
 */
export function useApi(path) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [error, setError] = useState(null);
  const seq = useRef(0);

  const reload = useCallback(async () => {
    if (!path) return null;
    const id = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const result = await api.get(path);
      if (seq.current === id) setData(result);
      return result;
    } catch (e) {
      if (seq.current === id) setError(e);
      return null;
    } finally {
      if (seq.current === id) setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    if (path) reload();
    else {
      setLoading(false);
      setData(null);
    }
  }, [path, reload]);

  return { data, loading, error, reload, setData };
}

/** Extrai a lista de uma resposta paginada (Spring Page) ou de um array puro. */
export function pageContent(resp) {
  if (!resp) return [];
  if (Array.isArray(resp)) return resp;
  return resp.content || [];
}

export function pageMeta(resp) {
  if (!resp || Array.isArray(resp)) return { totalPages: 1, totalElements: pageContent(resp).length, number: 0 };
  return {
    totalPages: resp.totalPages ?? 1,
    totalElements: resp.totalElements ?? (resp.content || []).length,
    number: resp.number ?? 0,
  };
}
