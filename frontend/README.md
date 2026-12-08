# Empresa360 — Frontend

Interface web do ERP Empresa360: React + Vite (JavaScript puro), consumindo a API
descrita em `../CONTRATO-API.md`.

## Como rodar (desenvolvimento)

Pré-requisitos: Node 24 e o backend rodando em `http://localhost:8080`.

```bash
npm install
npm run dev        # http://localhost:5173 (proxy /api → localhost:8080)
```

Contas de demonstração (seed dev): `admin@empresa360.local / admin123`,
`financeiro@empresa360.local / financ123`, `vendedor@empresa360.local / venda123`,
`estoque@empresa360.local / estoque123`.

## Testes e build

```bash
npm test           # Vitest + Testing Library (60 testes)
npm run build      # gera dist/
npm run preview    # serve o build em http://localhost:4173
```

## Produção

- Variável `VITE_API_URL`: URL base da API (ex.: `https://api.exemplo.com/api`).
  Vazia = mesma origem em `/api`.
- `Dockerfile` incluso: build Node → nginx servindo o `dist/` com fallback SPA
  e proxy `/api` para o serviço `backend:8080` (ver `nginx.conf`).

## Estrutura

```
src/
  api/client.js        # cliente HTTP (JWT, ProblemDetail, 401 → logout)
  auth/AuthContext.jsx # sessão, login/logout, confirmação via /auth/eu
  components/          # Layout (menu por papel), UI, gráficos SVG, editor de itens
  hooks/useApi.js      # busca com loading/erro + helpers de paginação
  pages/               # Login, Dashboard, Pessoas, Produtos, Pedidos, Compras,
                       # Financeiro, Relatórios, Admin (Usuários/Auditoria)
  utils/               # formatação pt-BR, validadores CPF/CNPJ, papéis
  tests/               # suíte Vitest
```

Papéis (`ADMIN`, `FINANCEIRO`, `VENDEDOR`, `ESTOQUE`) controlam menu, rotas e
botões de escrita conforme o contrato da API. Gráficos são SVG próprio
(sem dependência externa de charting).
