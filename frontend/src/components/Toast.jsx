import { createContext, useCallback, useContext, useRef, useState } from 'react';

const ToastContext = createContext({ toast: () => {}, toastSucesso: () => {}, toastErro: () => {} });

/** Toasts padronizados de sucesso/erro (aria-live para leitores de tela). */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const remover = useCallback((id) => setToasts((ts) => ts.filter((t) => t.id !== id)), []);

  const toast = useCallback(
    (mensagem, tipo = 'sucesso', duracao = 4500) => {
      idRef.current += 1;
      const id = idRef.current;
      setToasts((ts) => [...ts.slice(-3), { id, mensagem, tipo }]);
      if (duracao > 0) setTimeout(() => remover(id), duracao);
      return id;
    },
    [remover],
  );

  const toastSucesso = useCallback((m) => toast(m, 'sucesso'), [toast]);
  const toastErro = useCallback((m) => toast(m, 'erro', 7000), [toast]);

  return (
    <ToastContext.Provider value={{ toast, toastSucesso, toastErro }}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-atomic="false">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tipo}`} role={t.tipo === 'erro' ? 'alert' : 'status'}>
            <span>{t.mensagem}</span>
            <button type="button" className="toast-close" aria-label="Fechar aviso" onClick={() => remover(t.id)}>
              ✕
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
