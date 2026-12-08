# Empresa360 — ERP para pequenas empresas

ERP full-stack completo: **Java 21 + Spring Boot 4** no backend, **PostgreSQL** (SQL com migrações Flyway) no banco e **React + Vite em JavaScript** no frontend. Vendas, estoque com custo médio ponderado, compras, financeiro (contas a receber/pagar, fluxo de caixa, inadimplência), relatórios e auditoria — com autenticação JWT e controle de acesso por papel.

> Projeto de portfólio construído para demonstrar uma stack completa de ponta a ponta: API REST documentada (OpenAPI), regras de negócio transacionais, testes automatizados nos dois lados e CI no GitHub Actions.

## Arquitetura

```mermaid
flowchart LR
    subgraph Cliente
        FE[Frontend React + Vite<br/>JavaScript]
    end
    subgraph Servidor
        API[API REST Spring Boot 4<br/>Java 21 · JWT · JPA]
        DB[(PostgreSQL 16<br/>Flyway V1–V6)]
    end
    FE -->|JSON + Bearer JWT| API
    API -->|JPA / SQL agregado| DB
```

- **Backend** (`backend/`): Spring Web + Data JPA + Security (JWT HS256 stateless, BCrypt) + Validation + Flyway + springdoc-openapi. Erros em ProblemDetail (RFC 7807), dinheiro em `BigDecimal`, lock otimista (`@Version`) nas entidades principais.
- **Frontend** (`frontend/`): React 18 + Vite em JavaScript puro (`.jsx`), react-router, gráficos SVG interativos (tooltip em hover/foco, pontos acessíveis por teclado e tabela de dados para leitores de tela), formatação pt-BR. Consome a API real com JWT; menu e rotas respeitam o papel do usuário. Dashboard com seletor de período (7/30/90 dias) e variação percentual vs. período anterior; listas com busca instantânea (debounce), ordenação clicável e **exportação CSV** respeitando os filtros; tema claro/escuro persistido; atalhos de teclado (`/` busca, `n` novo registro); toasts de sucesso/erro; máscaras de CPF/CNPJ, telefone, CEP e moeda em JS puro — tudo sem dependências novas.
- **Banco**: PostgreSQL em produção; H2 nos perfis `dev`/`test`. Migrações Flyway versionadas com tabelas, FKs, índices, constraints e views de relatório.

## Módulos

| Módulo | O que faz |
|---|---|
| Autenticação | Login JWT, papéis `ADMIN`, `FINANCEIRO`, `VENDEDOR`, `ESTOQUE` com autorização por endpoint |
| Clientes e fornecedores | CRUD com validação de CPF/CNPJ (dígito verificador), busca paginada, soft delete |
| Produtos e estoque | Movimentações auditáveis (entrada/saída/ajuste), custo médio ponderado, alerta de estoque mínimo, saldo nunca negativo |
| Pedidos de venda | Máquina de estados `RASCUNHO → CONFIRMADO → FATURADO → ENTREGUE` (+ `CANCELADO` com estorno), baixa de estoque transacional, teto de desconto por papel |
| Compras | Pedido ao fornecedor; recebimento gera entrada de estoque e contas a pagar |
| Financeiro | Contas a receber/pagar com parcelas, baixa com data/forma, fluxo de caixa realizado × previsto, inadimplência |
| Relatórios | Dashboard, vendas por período, top produtos/clientes, contas vencendo (SQL agregado) |
| Auditoria | Registro das alterações relevantes, consultável pelo ADMIN |

## Como rodar

### Opção 1 — Docker Compose (recomendado)

```bash
cp .env.example .env   # ajuste as senhas e o JWT_SECRET
docker compose up --build
```

- Frontend: http://localhost:5173
- API: http://localhost:8080 · Swagger: http://localhost:8080/swagger-ui.html

> No Compose o backend roda no perfil `prod` (PostgreSQL). O seed de demonstração é do perfil `dev`; para explorar com dados prontos, use a opção 2 ou crie o primeiro usuário via banco/API conforme o `.env`.

### Opção 2 — Desenvolvimento local (com seed de demonstração)

Backend (Java 21):

```bash
cd backend
bash ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev
```

Frontend (Node 22+):

```bash
cd frontend
npm install
npm run dev
```

Acesse http://localhost:5173. O Vite faz proxy de `/api` para `http://localhost:8080`.

### Credenciais de demonstração (perfil `dev`)

| Papel | E-mail | Senha |
|---|---|---|
| ADMIN | admin@empresa360.local | admin123 |
| FINANCEIRO | financeiro@empresa360.local | financ123 |
| VENDEDOR | vendedor@empresa360.local | venda123 |
| ESTOQUE | estoque@empresa360.local | estoque123 |

O seed inclui clientes, fornecedores, produtos (um abaixo do estoque mínimo), pedidos em todos os status e lançamentos financeiros — o dashboard já abre com dados.

## Endpoints principais

Contrato completo em [`CONTRATO-API.md`](CONTRATO-API.md); documentação interativa em `/swagger-ui.html`.

- `POST /api/auth/login` · `GET /api/auth/eu`
- `GET/POST/PUT/DELETE /api/clientes`, `/api/fornecedores`, `/api/produtos`
- `POST /api/produtos/{id}/movimentacoes` · `GET /api/estoque/alertas`
- `POST /api/pedidos` · `/confirmar` · `/faturar` · `/entregar` · `/cancelar`
- `POST /api/compras` · `/enviar` · `/receber` · `/cancelar`
- `GET /api/financeiro/receber|pagar` · `/baixar` · `/fluxo-caixa` · `/inadimplencia`
- `GET /api/dashboard/resumo` · `/api/relatorios/*` · `GET /api/auditoria`

## Testes e CI

```bash
cd backend && bash ./mvnw verify   # 259 testes (unitários + integração MockMvc/H2)
cd frontend && npm test            # 102 testes (Vitest + Testing Library)
cd frontend && npm run build
```

O workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) roda três jobs a cada push: backend (`bash ./mvnw verify`), integração contra **PostgreSQL real** (service container, valida as migrações Flyway no banco de produção) e frontend (testes + build).

## Decisões e limitações

- **JWT sem refresh token**: sessão stateless simples; revogação/expiração curta com refresh fica como evolução.
- **Estorno de estoque** devolve pelo custo médio atual (não pelo custo histórico da saída).
- **Cancelar pedido faturado com parcela já paga** retorna 409 — exige estorno financeiro manual antes.
- **Listas de apoio no frontend** (clientes/produtos nos formulários) buscam até 100 registros; para bases grandes, o próximo passo é um seletor com busca no servidor.
- **Docker** foi revisado à mão (builds multi-stage, healthchecks, usuário não-root) — o ambiente de desenvolvimento deste projeto não executa Docker; a validação do Compose acontece no primeiro `docker compose up`.
- Testes de integração com PostgreSQL rodam no CI (service container); localmente a suíte usa H2 com o mesmo SQL das migrações.

## Estrutura

```
empresa360/
├── backend/                 # Spring Boot 4 (Java 21)
│   ├── src/main/java/br/com/euowender/empresa360/
│   │   ├── dominio/         # entidades, enums, máquinas de estado
│   │   ├── servico/         # regras de negócio transacionais
│   │   ├── controle/        # controllers REST
│   │   ├── seguranca/       # JWT + autorização por papel
│   │   └── excecao/         # ProblemDetail RFC 7807
│   ├── src/main/resources/db/migration/   # Flyway V1–V6
│   └── Dockerfile
├── frontend/                # React + Vite (JavaScript)
│   ├── src/pages/           # dashboard, pedidos, financeiro, relatórios...
│   ├── src/api/             # cliente HTTP com JWT e ProblemDetail
│   ├── src/tests/           # Vitest + Testing Library
│   └── Dockerfile
├── docker-compose.yml
└── CONTRATO-API.md
```

## Licença

MIT — veja [LICENSE](LICENSE).
