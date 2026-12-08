# Empresa360 — Frontend

Interface web do ERP Empresa360: React + Vite (JavaScript puro), consumindo a API
descrita em `../CONTRATO-API.md`.

## Demonstração (GitHub Pages)

A vitrine pública é a demonstração estática em
[euowender.github.io/empresa360](https://euowender.github.io/empresa360/):
build com `VITE_DEMO_MODE=1` e `VITE_BASE=/empresa360/`, publicada pelo
workflow `../.github/workflows/pages.yml`. Nesse modo não há backend — o
cliente HTTP usa a camada mock em memória de `src/demo/` (seed fictício,
mesmas rotas e regras do contrato), as telas mostram o banner "Versão de
demonstração — dados fictícios", a tela de login lista as contas demo
clicáveis e o 2FA é simulado com aviso (qualquer código de 6 dígitos).
O roteador vira `HashRouter`, pois o GitHub Pages não tem fallback de SPA.
Sem `VITE_DEMO_MODE`, o mock nem entra no bundle.

Para gerar e conferir a build de demonstração localmente:

```bash
VITE_DEMO_MODE=1 VITE_BASE=/empresa360/ npm run build
npm run preview   # ou qualquer servidor estático servindo dist/ em /empresa360/
```

## Como rodar (desenvolvimento)

Pré-requisitos: Node 24 e o backend rodando em `http://localhost:8080`.

```bash
npm install
npm run dev        # http://localhost:5173 (proxy /api → localhost:8080)
```

A tela de login abre vazia, sem contas pré-preenchidas: use **Criar conta**
para cadastrar um usuário novo ou entre com uma conta do seed dev
(`admin@empresa360.local / admin123`, `financeiro@empresa360.local / financ123`,
`vendedor@empresa360.local / venda123`, `estoque@empresa360.local / estoque123`).
No primeiro acesso, o sistema pede a configuração da verificação em duas
etapas (QR code para o aplicativo autenticador); nos logins seguintes, pede o
código de 6 dígitos.

## Testes e build

```bash
npm test           # Vitest + Testing Library (135 testes, inclui o modo demo)
npm run build      # gera dist/
npm run preview    # serve o build em http://localhost:4173
```

## Produção

- Variável `VITE_API_URL`: URL base da API (ex.: `https://api.exemplo.com/api`).
  Vazia = mesma origem em `/api`.
- Variável `VITE_BASE`: base de assets/rotas (ex.: `/empresa360/` no GitHub
  Pages). Vazia = raiz `/`.
- Variável `VITE_DEMO_MODE=1`: liga a demonstração sem backend (ver acima).
- `Dockerfile` incluso: build Node → nginx servindo o `dist/` com fallback SPA
  e proxy `/api` para o serviço `backend:8080` (ver `nginx.conf`).

## Estrutura

```
src/
  api/client.js        # cliente HTTP (JWT, ProblemDetail, 401 → logout; no demo, mock)
  auth/AuthContext.jsx # sessão, cadastro, login em duas etapas (2FA), logout
  components/          # Layout (menu por papel + tema), UI (ordenação/CSV/período),
                       # gráficos SVG interativos, toasts, editor de itens, banner demo
  demo/                # modo de demonstração: demoMode (flag), demoSeed (dados
                       # fictícios), demoApi (rotas/regras em memória)
  hooks/               # useApi (loading/erro), useDebouncedValue, useKeyboardShortcuts
  pages/               # Login, Cadastro, Configurar2fa, Verificar2fa, Dashboard,
                       # Financeiro, Relatórios, Admin (Usuários/Auditoria)
  utils/               # formatação pt-BR, validadores CPF/CNPJ, papéis, CSV,
                       # máscaras (telefone/CEP/moeda), tabela (busca/ordenação/
                       # paginação no cliente), períodos/comparativos
  tests/               # suíte Vitest (135 testes)
```

## Experiência de uso

- **Dashboard**: seletor de período (7/30/90 dias), cartões com variação
  percentual vs. período anterior e gráficos com tooltip (mouse e teclado).
- **Listas**: busca instantânea com debounce, colunas ordenáveis (`aria-sort`)
  e botão **Exportar CSV** (busca todas as páginas com os filtros atuais;
  separador `;` + BOM para o Excel).
- **Tema**: claro/escuro com alternância no menu, persistido em `localStorage`
  (respeita `prefers-color-scheme` na primeira visita).
- **Atalhos**: `/` foca a busca e `n` abre o novo registro da tela atual.
- **Formulários**: máscaras progressivas de CPF/CNPJ, telefone, CEP e moeda
  (dígitos como centavos), toasts de sucesso/erro e foco visível.

Papéis (`ADMIN`, `FINANCEIRO`, `VENDEDOR`, `ESTOQUE`) controlam menu, rotas e
botões de escrita conforme o contrato da API. Gráficos são SVG próprio
(sem dependência externa de charting).
