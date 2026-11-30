# DACOM Horários — Gestão de Horários e Carga Horária Docente

Projeto da disciplina AS66A (UTFPR-CP). Cliente: prof. Lucas Sampaio (chefe do DACOM).

O sistema lê os horários dos docentes (planilha gerada pelo RPA do DACOM), calcula a carga
horária de cada um considerando reduções (pós-graduação e cargos de gestão), compara com a
meta (LDB: média de 8 h/semana = 9,6 aulas), aponta inconsistências (conflitos de horário e
de sala) e gera relatórios.

## 6. Tecnologias utilizadas

- **Linguagens:** JavaScript, TypeScript
- **Frameworks:** React, NodeJS, Express
- **Ferramentas de desenvolvimento:** VS Code
- **Banco de dados:** MongoDB
- **Infraestrutura/Outros:** GitHub (repositório) e Figma (prototipagem)
- **Gerenciamento de processos/tarefas:** Project/Board Kanban do GitHub

| Tecnologia | Onde aparece no projeto |
|---|---|
| JavaScript | Front-end (`frontend/src`, React/JSX) |
| TypeScript | Todo o backend (`backend/src` e `backend/test`), com `strict` ligado |
| React | Interface (`frontend`), com Vite e react-router |
| Node.js | Ambiente de execução do backend (e das ferramentas do front) |
| Express | Camada HTTP do backend (`backend/src/app.ts`, `http/express.ts`, `http/middlewares.ts`) |
| MongoDB | Banco de dados, acessado com Mongoose (`backend/src/repositorios/MongoRepositorio.ts`) |
| VS Code | Configuração em `.vscode/` (extensões recomendadas, depuração do backend e dos testes) |
| GitHub | Repositório, Pull Requests, modelos de Issue/PR e CI (`.github/`) |
| Figma | Protótipo das telas: **[colocar o link do Figma do grupo aqui]** |
| Kanban do GitHub | Quadro de tarefas: `docs/GITHUB_PROJECTS.md` e `scripts/criar-kanban.sh` |

## Estrutura

```
dacom-horarios/
├── backend/    API REST: Node.js + Express + TypeScript + MongoDB
├── frontend/   Interface: React + Vite
├── docs/       Guia do quadro Kanban (GitHub Projects)
├── scripts/    Criação das tarefas no GitHub (gh CLI)
├── .github/    CI (GitHub Actions) e modelos de Issue e Pull Request
└── .vscode/    Configuração do VS Code
```

## Requisitos

- **Node.js 20.12 ou superior** (recomendado 22). Verifique com `node -v`.
- **MongoDB**: use o `docker-compose.yml` do backend (precisa do Docker) **ou** uma conta gratuita do
  MongoDB Atlas (informe a string de conexão em `MONGODB_URI`).

## Como rodar (três terminais)

```bash
# 1) MongoDB (pasta backend) — se for usar Docker
cd backend
docker compose up -d

# 2) Backend (http://localhost:3000)
cd backend
cp .env.example .env     # no Windows: copy .env.example .env
npm install
npm run dev              # na 1ª vez cria as coleções e carrega dados de exemplo

# 3) Frontend (http://localhost:5173)
cd frontend
npm install
npm run dev
```

Abra http://localhost:5173 e entre com uma das contas de exemplo:

| Cargo | E-mail | Senha |
|---|---|---|
| Administrador / Comissão de Horários DACOM | admin@utfpr.edu.br | dacom2026 |
| Chefia do DACOM | chefia@utfpr.edu.br | dacom2026 |
| Docente (ligada ao registro de Karina Lopes Teixeira) | docente@utfpr.edu.br | dacom2026 |

Essas credenciais são **apenas de desenvolvimento** (definidas por `SEED_SENHA`).

## Testes

```bash
cd backend
npm test             # testes de regras, importação, cadastro, permissões e API (repositório em memória)
npm run typecheck    # TypeScript estrito
```

O contrato do repositório também roda contra um **MongoDB real**. Use um banco só de teste
(os dados dele são apagados a cada teste):

```bash
# Linux/macOS
MONGODB_URI_TESTE=mongodb://127.0.0.1:27017/dacom_teste npm test
# Windows (PowerShell)
$env:MONGODB_URI_TESTE="mongodb://127.0.0.1:27017/dacom_teste"; npm test
```

O CI do GitHub (`.github/workflows/ci.yml`) faz isso automaticamente a cada push, com um MongoDB em contêiner.

## Cadastro, cargos e permissões

Na primeira tela há o botão **Registrar-se** (canto superior direito). O formulário pede nome
completo, e-mail, senha e **cargo**. Por segurança, o cadastro nasce **pendente**: só entra no
sistema depois que a Comissão de Horários o aprova na tela **Usuários** (sem isso, qualquer pessoa
poderia se cadastrar como administrador).

| Tela | Comissão de Horários | Chefia do DACOM | Docente |
|---|---|---|---|
| Painel, Docentes, Detalhe do docente | sim | sim (leitura) | não |
| Grade de horários | sim | sim | sim |
| Meu horário (própria carga e grade) | — | — | sim |
| Inconsistências, Relatório | sim | sim | não |
| Importação de Dados, editar reduções e docentes | sim | não | não |
| Usuários (aprovar, recusar, trocar cargo) | sim | não | não |

- Sem login, nenhuma tela interna abre (o usuário vai para o login).
- As permissões são conferidas **no backend em toda requisição**; o menu do front só espelha isso.
- O botão **Sair** fica ao lado do nome de quem está logado, no menu lateral.
- Para mudar uma permissão, edite `backend/src/dominio/permissoes.ts`.

## Arquitetura

```
Planilha (Google Drive / CSV) -> Importação -> MongoDB -> Regras de negócio -> API REST (Express) -> Front-end React
```

- O front-end **nunca** acessa o banco: só conversa com a API (JSON sobre HTTP, token JWT).
- As regras (carga, meta, status, conflitos) ficam no backend, em `backend/src/dominio/regras.ts`.
- O acesso aos dados passa por uma interface (`Repositorio`): o MongoDB é a implementação real e uma
  versão em memória é usada nos testes.
- Em desenvolvimento, o Vite encaminha `/api` para o backend (sem problemas de CORS).

Detalhes de endpoints, modelagem do MongoDB e importação: `backend/README.md`.

## Subindo no GitHub (primeira vez)

```bash
git init
git add .
git commit -m "feat: projeto DACOM Horários (backend + frontend)"
git branch -M main
git remote add origin <URL-DO-REPOSITORIO>
git push -u origin main
```

O `.gitignore` já evita enviar `node_modules`, `dist` e `.env`. Depois, monte o quadro Kanban
seguindo `docs/GITHUB_PROJECTS.md`. Faça commits pequenos e frequentes, por integrante: eles são a evidência do trabalho.

## O que foi verificado e o que falta

- **Verificado durante o desenvolvimento:** regras de negócio, importação, autenticação, cadastro, permissões
  e a lógica das rotas (testes automatizados com repositório em memória); tipos do TypeScript em modo
  estrito; renderização dos componentes React e a camada de API do front contra a lógica do backend.
- **Ainda precisa ser executado por vocês:** o servidor Express e o acesso ao MongoDB reais
  (`npm install` + MongoDB no ar). O teste de contrato (`MONGODB_URI_TESTE`) e o CI do GitHub verificam o
  `MongoRepositorio`; se algo falhar neles, é nele que se deve olhar primeiro.
- O formato da planilha de exemplo (`backend/data/exemplo_horarios.csv`) foi **definido pelo grupo**
  e os dados são fictícios. Ao receber a planilha real do DACOM, ajuste `backend/src/dominio/planilha.ts`.
- A importação lê o Google Sheets quando a planilha é publicada/compartilhada por link (CSV). Planilhas
  privadas exigiriam autenticação com a API do Google (não implementada).
- Não há recuperação de senha nem envio de e-mail (a aprovação do cadastro é feita na tela Usuários).
- O front-end não possui testes automatizados; os testes manuais estão na documentação.
- O front-end está em JavaScript; migrar para TypeScript (`.tsx`) é possível sem mudar a arquitetura.
