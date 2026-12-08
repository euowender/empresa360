import { useEffect } from 'react';

function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

/**
 * Atalhos de teclado das telas de lista:
 * - "/" foca o campo de busca ([data-search-input])
 * - "n" dispara onNew (novo registro), se fornecido
 * Ignora quando o usuário está digitando em um campo (exceto "/" fora de campos).
 */
export function useKeyboardShortcuts({ onNew } = {}) {
  useEffect(() => {
    const handler = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      if (e.key === '/') {
        const input = document.querySelector('[data-search-input]');
        if (input) {
          e.preventDefault();
          input.focus();
          input.select?.();
        }
      } else if ((e.key === 'n' || e.key === 'N') && onNew) {
        e.preventDefault();
        onNew();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onNew]);
}
