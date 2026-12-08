# Empresa360 — ERP para pequenas empresas

ERP full-stack completo: **Java 21 + Spring Boot 4** no backend, **PostgreSQL** (SQL com migrações Flyway) no banco e **React + Vite em JavaScript** no frontend. Vendas, estoque com custo médio ponderado, compras, financeiro (contas a receber/pagar, fluxo de caixa, inadimplência), relatórios e auditoria — com autenticação JWT e controle de acesso por papel.

> Projeto de portfólio construído para demonstrar uma stack completa de ponta a ponta: API REST documentada (OpenAPI), regras de negócio transacionais, testes automatizados nos dois lados e CI no GitHub Actions.

## Demonstração interativa

**[euowender.github.io/empresa360](https://euowender.github.io/empresa360/)** — o frontend roda no GitHub Pages em **modo de demonstração**: sem backend, com dados fictícios em memória (seed realista com pedidos, estoque e financeiro coerentes). Dá para navegar por todas as telas e criar/editar/excluir registros durante a sessão; ao recarregar, os dados voltam ao seed.

Entre com uma das contas de demonstração (a tela de login as lista, clicáveis):

| Papel | E-mail | Senha |
|---|---|---|
| ADMIN | admin@empresa360.local | admin123 |
| FINANCEIRO | financeiro@empresa360.local | financ123 |
| VENDEDOR | vendedor@empresa360.local | venda123 |
| ESTOQUE | estoque@empresa360.local | estoque123 |

No primeiro acesso, o sistema pede a configuração da verificação em duas etapas: na demonstração o QR/chave são fictícios e **qualquer código de 6 dígitos é aceito** (a tela avisa isso — não há segurança real na demo). Também é possível criar uma conta nova, que existe só na sessão do navegador. A versão completa, com backend Java + PostgreSQL, roda localmente conforme [Como rodar](#como-rodar); o backend não está publicado.

## Arquitetura

```mermaid
flowchart LR
    subgraph Cliente
        FE[Frontend React + Vite<br/>JavaScript]
    end
    subgraph Servidor
        API[API REST Spring Boot 4<br/>Java 21 · JWT · JPA]
        DB[(PostgreSQL 16<br/>Flyway V1–V7)]
    end
    FE -->|JSON + Bearer JWT| API
    API -->|JPA / SQL agregado| DB
```

- **Backend** (`backend/`): Spring Web + Data JPA + Security (JWT HS256 stateless, BCrypt custo 12, 2FA TOTP com secret cifrado em AES-256-GCM) + Validation + Flyway + springdoc-openapi. Erros em ProblemDetail (RFC 7807), dinheiro em `BigDecimal`, lock otimista (`@Version`) nas entidades principais.
- **Frontend** (`frontend/`): React 18 + Vite em JavaScript puro (`.jsx`), react-router, gráficos SVG interativos (tooltip em hover/foco, pontos acessíveis por teclado e tabela de dados para leitores de tela), formatação pt-BR. Consome a API real com JWT; menu e rotas respeitam o papel do usuário. Dashboard com seletor de período (7/30/90 dias) e variação percentual vs. período anterior; listas com busca instantânea (debounce), ordenação clicável e **exportação CSV** respeitando os filtros; tema claro/escuro persistido; atalhos de teclado (`/` busca, `n` novo registro); toasts de sucesso/erro; máscaras de CPF/CNPJ, telefone, CEP e moeda em JS puro — tudo sem dependências novas.
- **Banco**: PostgreSQL em produção; H2 nos perfis `dev`/`test`. Migrações Flyway versionadas com tabelas, FKs, índices, constraints e views de relatório.

## Módulos

| Módulo | O que faz |
|---|---|
| Autenticação | Cadastro de conta, login em duas etapas (senha + código TOTP), papéis `ADMIN`, `FINANCEIRO`, `VENDEDOR`, `ESTOQUE` com autorização por endpoint |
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

### Credenciais de demonstração (perfil `dev` e GitHub Pages)

As mesmas contas da [demonstração interativa](https://euowender.github.io/empresa360/) (tabela no topo). No perfil `dev` local, o seed inclui clientes, fornecedores, produtos (um abaixo do estoque mínimo), pedidos em todos os status e lançamentos financeiros — o dashboard já abre com dados. No primeiro login de cada usuário do seed, o sistema pede a configuração da verificação em duas etapas (QR code para o aplicativo autenticador); nos logins seguintes, pede o código de 6 dígitos. Na demonstração do GitHub Pages, o 2FA é simulado: qualquer código de 6 dígitos entra, com aviso na tela.

## Endpoints principais

Contrato completo em [`CONTRATO-API.md`](CONTRATO-API.md); documentação interativa em `/swagger-ui.html`.

- `POST /api/auth/registro` · `POST /api/auth/login` · `POST /api/auth/2fa/configurar` · `POST /api/auth/2fa/ativar` · `POST /api/auth/2fa/verificar` · `GET /api/auth/eu`
- `GET/POST/PUT/DELETE /api/clientes`, `/api/fornecedores`, `/api/produtos`
- `POST /api/produtos/{id}/movimentacoes` · `GET /api/estoque/alertas`
- `POST /api/pedidos` · `/confirmar` · `/faturar` · `/entregar` · `/cancelar`
- `POST /api/compras` · `/enviar` · `/receber` · `/cancelar`
- `GET /api/financeiro/receber|pagar` · `/baixar` · `/fluxo-caixa` · `/inadimplencia`
- `GET /api/dashboard/resumo` · `/api/relatorios/*` · `GET /api/auditoria`

## Autenticação e segurança

- **Cadastro**: `POST /api/auth/registro` cria a conta (papel `ADMIN`, senha mínima de 8 caracteres); e-mail duplicado retorna 409.
- **Senhas**: gravadas apenas como hash BCrypt com custo 12 — nunca em texto claro.
- **Login em duas etapas (2FA)**: e-mail/senha corretos emitem um desafio curto (JWT de 5 minutos com propósito `2fa`, que não autentica a API). O JWT de acesso só é entregue após o código TOTP (RFC 6238: HMAC-SHA1, 6 dígitos, janela de ±1 passo de 30 s) ser confirmado — na ativação inicial ou em cada login.
- **Criptografia do secret TOTP**: o secret de cada usuário é gravado cifrado com AES-256-GCM (IV aleatório por registro). A chave vem de `APP_ENCRYPTION_KEY` (Base64 de 32 bytes); se ausente, é derivada do `JWT_SECRET` via SHA-256 — em produção, defina a chave própria.
- **Limite de tentativas**: após 5 códigos incorretos no mesmo desafio, novas tentativas retornam 429 e é preciso fazer login novamente.
- **Tela de login limpa**: o frontend não pré-preenche credenciais nem exibe contas de demonstração; o desafio 2FA fica apenas em memória, nunca em `localStorage`.

## Testes e CI

```bash
cd backend && bash ./mvnw verify   # 279 testes (unitários + integração MockMvc/H2)
cd frontend && npm test            # 135 testes (Vitest + Testing Library, inclui o modo demo)
cd frontend && npm run build
# Build da demonstração (GitHub Pages):
cd frontend && VITE_DEMO_MODE=1 VITE_BASE=/empresa360/ npm run build
```

O workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) roda três jobs a cada push: backend (`bash ./mvnw verify`), integração contra **PostgreSQL real** (service container, valida as migrações Flyway no banco de produção) e frontend (testes + build). O workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) publica a demonstração no GitHub Pages (build com `VITE_DEMO_MODE=1` e `VITE_BASE=/empresa360/`).

### Modo de demonstração (frontend sem backend)

Com `VITE_DEMO_MODE=1`, o cliente HTTP troca a rede por uma camada mock em JavaScript (`frontend/src/demo/`): seed fictício em memória com datas relativas a hoje, mesmas rotas/formatos do [contrato da API](CONTRATO-API.md) (paginação Spring Page, erros ProblemDetail, papéis) e as regras principais — máquina de estados de pedidos/compras, baixa e estorno de estoque, custo médio ponderado, parcelas e fluxo de caixa derivados dos dados. As telas exibem o banner "Versão de demonstração — dados fictícios"; o roteador vira `HashRouter` (o Pages não tem fallback de SPA) e a base de assets é configurável via `VITE_BASE`. Sem a variável, o mock nem entra no bundle e o comportamento com a API real é o mesmo de antes.

## Decisões e limitações

- **JWT sem refresh token**: sessão stateless simples; revogação/expiração curta com refresh fica como evolução.
- **2FA sem códigos de recuperação**: quem perde o autenticador precisa de reset assistido por um ADMIN no banco; códigos de recuperação ficam como evolução.
- **Limite de tentativas do 2FA em memória**: adequado a instância única; em múltiplas instâncias, o contador deveria ir para um armazenamento compartilhado (ex.: Redis).
- **Estorno de estoque** devolve pelo custo médio atual (não pelo custo histórico da saída).
- **Cancelar pedido faturado com parcela já paga** retorna 409 — exige estorno financeiro manual antes.
- **Listas de apoio no frontend** (clientes/produtos nos formulários) buscam até 100 registros; para bases grandes, o próximo passo é um seletor com busca no servidor.
- **Docker** foi revisado à mão (builds multi-stage, healthchecks, usuário não-root) — o ambiente de desenvolvimento deste projeto não executa Docker; a validação do Compose acontece no primeiro `docker compose up`.
- Testes de integração com PostgreSQL rodam no CI (service container); localmente a suíte usa H2 com o mesmo SQL das migrações.
- **Demonstração do GitHub Pages**: dados só em memória (recarregar restaura o seed e apaga contas criadas na sessão); senhas do seed são fictícias e o 2FA aceita qualquer código de 6 dígitos, com aviso na tela — a segurança real (BCrypt, TOTP, JWT) é a do backend, exercitada rodando o projeto localmente.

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
│   ├── src/demo/            # camada mock do modo de demonstração (Pages)
│   ├── src/tests/           # Vitest + Testing Library
│   └── Dockerfile
├── docker-compose.yml
└── CONTRATO-API.md
```

## Licença

MIT — veja [LICENSE](LICENSE).
