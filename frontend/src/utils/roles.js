// Regras de acesso por papel, conforme o CONTRATO-API.md.
// Papéis: ADMIN, FINANCEIRO, VENDEDOR, ESTOQUE.

export const PAPEIS = ['ADMIN', 'FINANCEIRO', 'VENDEDOR', 'ESTOQUE'];

/** Definição do menu lateral: rota, rótulo e papéis que enxergam o item. */
export const MENU = [
  { path: '/', label: 'Dashboard', icon: '◧', roles: PAPEIS },
  { path: '/clientes', label: 'Clientes', icon: '☺', roles: PAPEIS },
  { path: '/fornecedores', label: 'Fornecedores', icon: '▣', roles: PAPEIS },
  { path: '/produtos', label: 'Produtos / Estoque', icon: '▦', roles: PAPEIS },
  { path: '/pedidos', label: 'Pedidos', icon: '▤', roles: PAPEIS },
  { path: '/compras', label: 'Compras', icon: '▥', roles: PAPEIS },
  { path: '/financeiro', label: 'Financeiro', icon: '◉', roles: ['ADMIN', 'FINANCEIRO'] },
  { path: '/relatorios', label: 'Relatórios', icon: '◐', roles: PAPEIS },
  { path: '/usuarios', label: 'Usuários', icon: '⚿', roles: ['ADMIN'] },
  { path: '/auditoria', label: 'Auditoria', icon: '☰', roles: ['ADMIN'] },
];

export function canAccess(papel, roles) {
  return Boolean(papel) && roles.includes(papel);
}

export function menuForRole(papel) {
  return MENU.filter((item) => canAccess(papel, item.roles));
}

// Permissões de escrita por módulo (contrato):
export const canWriteClientes = (papel) => canAccess(papel, ['ADMIN', 'VENDEDOR']);
export const canWriteFornecedores = (papel) => canAccess(papel, ['ADMIN', 'ESTOQUE']);
export const canWriteProdutos = (papel) => canAccess(papel, ['ADMIN', 'ESTOQUE']);
export const canWritePedidos = (papel) => canAccess(papel, ['ADMIN', 'VENDEDOR']);
export const canWriteCompras = (papel) => canAccess(papel, ['ADMIN', 'ESTOQUE']);
export const canUseFinanceiro = (papel) => canAccess(papel, ['ADMIN', 'FINANCEIRO']);
export const isAdmin = (papel) => papel === 'ADMIN';

/** Desconto máximo do pedido por papel (contrato: VENDEDOR 10%, ADMIN 30%). */
export function maxDescontoPercentual(papel) {
  if (papel === 'ADMIN') return 30;
  if (papel === 'VENDEDOR') return 10;
  return 0;
}
