// Modo de demonstração (GitHub Pages): ativado na build com VITE_DEMO_MODE=1.
// Nesse modo o frontend não chama a API real — usa a camada de dados mock em
// memória (demoApi.js) com seed fictício, para recrutadores navegarem sem backend.
// Sem a variável, nada muda: o comportamento com a API real permanece intacto
// e o mock nem entra no bundle (constante de build, eliminada pelo bundler).

export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === '1' || import.meta.env.VITE_DEMO_MODE === 'true';

export function isDemoMode() {
  return DEMO_MODE;
}

export const DEMO_BANNER_TEXT = 'Versão de demonstração — dados fictícios';

export const DEMO_2FA_NOTICE = 'Demonstração — código aceito para fins de teste';

/** Contas de demonstração (as mesmas do seed dev documentado no README). */
export const DEMO_ACCOUNTS = [
  { papel: 'ADMIN', rotulo: 'Administrador', email: 'admin@empresa360.local', senha: 'admin123' },
  { papel: 'FINANCEIRO', rotulo: 'Financeiro', email: 'financeiro@empresa360.local', senha: 'financ123' },
  { papel: 'VENDEDOR', rotulo: 'Vendedor', email: 'vendedor@empresa360.local', senha: 'venda123' },
  { papel: 'ESTOQUE', rotulo: 'Estoque', email: 'estoque@empresa360.local', senha: 'estoque123' },
];
