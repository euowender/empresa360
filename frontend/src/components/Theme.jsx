import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const STORAGE_KEY = 'empresa360-tema';
const ThemeContext = createContext({ tema: 'claro', alternarTema: () => {} });

export function temaInicial(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  try {
    const salvo = storage?.getItem(STORAGE_KEY);
    if (salvo === 'escuro' || salvo === 'claro') return salvo;
  } catch {
    /* armazenamento indisponível: usa o padrão */
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) return 'escuro';
  return 'claro';
}

export function ThemeProvider({ children }) {
  const [tema, setTema] = useState(() => temaInicial());

  useEffect(() => {
    document.documentElement.dataset.theme = tema === 'escuro' ? 'dark' : 'light';
    try {
      localStorage.setItem(STORAGE_KEY, tema);
    } catch {
      /* ignora: tema segue só na sessão */
    }
  }, [tema]);

  const alternarTema = useCallback(() => setTema((t) => (t === 'escuro' ? 'claro' : 'escuro')), []);

  return <ThemeContext.Provider value={{ tema, alternarTema }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeToggle() {
  const { tema, alternarTema } = useTheme();
  const escuro = tema === 'escuro';
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm theme-toggle"
      onClick={alternarTema}
      aria-pressed={escuro}
      aria-label={escuro ? 'Usar tema claro' : 'Usar tema escuro'}
      title={escuro ? 'Tema claro' : 'Tema escuro'}
    >
      {escuro ? '☀ Claro' : '☾ Escuro'}
    </button>
  );
}
