# Gestão de Horários — Front-end (DACOM/UTFPR)

Front-end em **React** do sistema de gestão de horários e carga horária dos
docentes do DACOM.

## Estrutura do projeto

```
frontend/
├── index.html              # HTML raiz
├── package.json
├── vite.config.js
└── src/
    ├── main.jsx             # ponto de entrada da aplicação
    ├── App.jsx               # define as rotas (quais telas existem)
    ├── index.css             # estilos globais
    ├── auth.js               # sessão (token) no navegador
    ├── utils.js              # formatação e rótulos de status
    ├── permissoes.js         # cargos do cadastro e funções de permissão
    ├── hooks/useFetch.js     # carregando / erro / tentar novamente
    ├── api/
    │   ├── http.js           # único fetch: token, erros, sessão expirada
    │   └── horarios.js       # uma função por endpoint do backend
    ├── components/
    │   ├── Sidebar.jsx        # menu lateral de navegação (tema escuro)
    │   ├── Card.jsx           # card de indicador
    │   ├── Badge.jsx          # selo colorido de status
    │   ├── Estado.jsx         # "Carregando..." / erro com botão de nova tentativa
    │   ├── LayoutComMenu.jsx  # menu lateral + conteúdo
    │   ├── AcessoNegado.jsx   # tela para quem não tem permissão
    │   └── ProtectedRoute.jsx # exige login e a permissão do cargo
    └── pages/
        ├── Landing.jsx        # página inicial pública (/)
        ├── Login.jsx          # tela de login (/login)
        ├── Registro.jsx       # cadastro: nome, e-mail, senha e cargo (/registro)
        ├── Dashboard.jsx      # Painel central (/painel)
        ├── Docentes.jsx       # lista de docentes com busca (/docentes)
        ├── DocenteDetalhe.jsx # grade individual do docente (/docentes/:id)
        ├── GradeHorarios.jsx  # mapa semanal consolidado (/grade)
        ├── Alertas.jsx        # tela de Inconsistências (/inconsistencias)
        ├── Relatorios.jsx     # geração de relatório (/relatorio)
        ├── ImportacaoDados.jsx # status de sincronização (/importacao)
        ├── MeuHorario.jsx     # o docente vê só a própria carga (/meu-horario)
        └── Usuarios.jsx       # aprovar cadastros e definir cargos (/usuarios)
```

## Como rodar o projeto

Pré-requisito: **Node.js 20.12 ou superior** (recomendado 22; o backend usa a mesma versão).
Para verificar se já tem: abra o terminal e digite `node -v`.

```bash
# 1. Entrar na pasta do projeto
cd frontend

# 2. Instalar as dependências (só precisa fazer isso uma vez)
npm install

# 3. Rodar o projeto em modo de desenvolvimento (com o backend rodando em outro terminal)
npm run dev
```

Depois do `npm run dev`, o terminal vai mostrar um endereço, geralmente
`http://localhost:5173`. Abra esse link no navegador para ver o sistema
funcionando.

## Como os dados funcionam

As telas buscam tudo no **backend** (pasta `../backend`: Express + MongoDB) por meio de `src/api/horarios.js`
(uma função por endpoint) e `src/api/http.js` (único lugar que usa `fetch`: coloca o token,
trata erros e redireciona ao login quando a sessão expira). O hook `src/hooks/useFetch.js`
cuida de "carregando", erro e "tentar novamente" em cada tela.

Em desenvolvimento, o Vite encaminha `/api` para `http://localhost:3000` (veja `vite.config.js`).
O backend precisa estar rodando (`cd ../backend && npm start`).

## Cadastro, login e permissões

- Na primeira tela (`/`), o botão **Registrar-se** (canto superior direito) abre `/registro`: nome completo,
  e-mail, senha, repetir a senha e **cargo** (Administrador / Comissão de Horários DACOM, Chefia do DACOM ou Docente).
  O cadastro fica **pendente** até a Comissão de Horários aprová-lo na tela Usuários.
- O login chama `POST /api/login`; o backend devolve um token JWT e o usuário (com cargo e lista de
  permissões), guardados em `localStorage` (`src/auth.js`). O botão **Sair** fica no menu lateral, ao lado do
  nome de quem está logado, e apaga a sessão.
- `components/ProtectedRoute.jsx` protege cada tela: sem sessão válida, vai para `/login` com a mensagem
  "Você precisa fazer login para acessar essa página."; logado, mas sem a permissão da tela, mostra "Acesso negado".
  O menu lateral só lista as telas que o cargo pode abrir.
- Se o backend responder 401 em qualquer chamada, a sessão é limpa e o usuário volta ao login.

**Importante:** as travas do front-end são só experiência do usuário. A segurança real (senha, token,
cargo e permissões) é conferida pelo backend em cada requisição.

## Próximos passos sugeridos

- Testes automatizados do front-end (Vitest + React Testing Library)
- Exportação do relatório em PDF "de verdade" (hoje: CSV e impressão do navegador)
- Recuperação de senha
