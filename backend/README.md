# Backend — API do DACOM Horários

**TypeScript + Node.js + Express + MongoDB (Mongoose).**

## Executar

```bash
docker compose up -d     # MongoDB local (ou use o MongoDB Atlas e ajuste MONGODB_URI)
cp .env.example .env     # no Windows: copy .env.example .env
npm install
npm run dev              # http://localhost:3000 — recarrega ao salvar; na 1ª vez carrega dados de exemplo
```

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor com recarga automática (tsx watch) |
| `npm start` | Servidor sem recarga |
| `npm run build` / `npm run start:prod` | Compila para `dist/` e roda o JavaScript gerado |
| `npm run seed` | Recarrega os dados de exemplo no MongoDB |
| `npm run typecheck` | Confere os tipos (TypeScript estrito) |
| `npm test` | Testes automatizados |

Configuração: `.env` (porta, `MONGODB_URI`, segredo do token, fonte da planilha).

## Organização do código

```
src/
├── server.ts / app.ts          Entrada: conecta ao MongoDB e monta o Express
├── config.ts                   Variáveis de ambiente
├── tipos.ts                    Tipos compartilhados (documentos, cargos, permissões)
├── dominio/                    Regras de negócio PURAS (sem banco e sem HTTP)
│   ├── regras.ts               Carga, meta, status e conflitos
│   ├── permissoes.ts           Cargos e o que cada um pode fazer
│   ├── auth.ts                 Hash de senha (scrypt) e token JWT
│   ├── planilha.ts, csv.ts     Leitura e validação da planilha
├── repositorios/
│   ├── Repositorio.ts          Contrato de acesso aos dados (interface)
│   ├── MongoRepositorio.ts     Implementação com MongoDB (Mongoose)
│   └── MemoriaRepositorio.ts   Implementação em memória (usada nos testes)
├── servicos/                   Consultas, inconsistências, importação e seed
└── http/
    ├── rotas.ts                Tabela de endpoints (método, caminho, permissão, função)
    ├── express.ts              Registra a tabela no Express (autenticar → exigir → executar)
    └── middlewares.ts          autenticar, exigir (permissão), tratarErros
test/                           Testes (node:test) e o teste de contrato do repositório
```

## Endpoints

Todos começam com `/api`. Exigem `Authorization: Bearer <token>`, exceto `/saude`, `/login` e `/registro`.
A coluna **Permissão** indica o que o cargo precisa ter (tabela em `src/dominio/permissoes.ts`); sem ela, a API responde 403.

| Método | Rota | Permissão | Descrição |
|---|---|---|---|
| GET | `/saude` | pública | Verifica se a API está no ar |
| POST | `/registro` | pública | `{nome, email, senha, cargo}` → cria conta **pendente** (201) |
| POST | `/login` | pública | `{email, senha}` → `{token, usuario}`; 403 se a conta estiver pendente ou recusada |
| GET | `/me` | logado | Usuário atual (com cargo e permissões) |
| GET | `/periodos` | logado | Anos disponíveis |
| GET | `/indicadores?ano=&semestre=` | painel | Totais, média, abaixo da meta, inconsistências, docentes |
| GET | `/docentes?busca=&status=&incluirInativos=` | docentes | Lista com carga, meta e status |
| GET | `/docentes/:id` | docente_detalhe (ou o próprio docente) | Reduções e grade semanal |
| PATCH | `/docentes/:id` | editar_docentes | `{ativo, email}` |
| POST | `/docentes/:id/reducoes` | editar_reducoes | `{tipo, aulas_reduzidas, inicio?, fim?, observacao?}` |
| DELETE | `/reducoes/:id` | editar_reducoes | Remove uma redução |
| GET | `/grade?ano=&semestre=` | grade | Mapa semanal consolidado |
| GET | `/inconsistencias?ano=` | inconsistencias | Conflitos e cargas fora da meta |
| POST | `/relatorios` | relatorio | `{ano, semestre|null}` (`null` = média anual) |
| GET | `/importacao/status` | importacao | Última importação e histórico |
| POST | `/importacao` | importar | Lê a planilha e atualiza o banco (`{csv}` opcional) |
| GET | `/usuarios` | usuarios | Lista contas (pendentes primeiro) e docentes para vínculo |
| PATCH | `/usuarios/:id` | usuarios | `{status, perfil, docenteId}`: aprovar, recusar, trocar cargo, vincular docente |

Erros voltam como `{"erro": "mensagem"}` (importação inválida: HTTP 422 com `detalhes`).
Os ids são textos (ObjectId do MongoDB).

## Modelagem do MongoDB

Cinco coleções. Dados que **sempre andam juntos ficam embutidos**; o resto é referência por id.

| Coleção | Campos principais | Observação |
|---|---|---|
| `usuarios` | nome, email (único), senhaHash, perfil, status, docenteId, criadoEm | Cadastro nasce `pendente` |
| `docentes` | nome (único), email, ativo, **reducoes[]** (tipo, aulasReduzidas, inicio, fim, observacao) | Reduções embutidas |
| `turmas` | disciplinaCodigo, disciplinaNome, codigoTurma, ano, semestre, **docenteIds[]** (refs), **aulas[]** (dia, horaInicio, horaFim, qtdAulas, sala) | Aulas embutidas; vários docentes por turma |
| `inconsistencias` | tipo, severidade, descricao, ano, semestre, docenteId, sala, ordem, resolvida | Recalculada após importações e mudanças de redução |
| `importacoes` | iniciadaEm, finalizadaEm, status, fonte, registrosLidos, mensagemErro | Histórico |

- Índices: e-mail único (`usuarios`), nome único (`docentes`), `(ano, semestre)` em `turmas`.
- **Por que embutir?** Uma turma sempre é lida com as suas aulas, e um docente com as suas reduções: uma consulta só, sem junções.
- **Importar duas vezes não duplica:** as turmas novas são gravadas primeiro (marcadas com um `importacaoId`) e só então as antigas
  do mesmo ano/semestre são apagadas; se a gravação falhar, as antigas continuam. (Transações do MongoDB exigem replica set.)

## Cadastro, cargos e permissões

- **Cargos** (campo `perfil`): `comissao` (Administrador / Comissão de Horários DACOM), `chefia` (Chefia do DACOM) e `docente`.
- O cadastro cria a conta com `status = pendente`. Só `ativo` consegue entrar; `recusado` perde o acesso na hora
  (o servidor recarrega o usuário do banco a cada requisição, então um token antigo deixa de valer).
- Docente: a conta é ligada ao registro de docente pelo nome (quando há um único igual); a Comissão pode ajustar o vínculo.
- Travas: ninguém remove o próprio acesso de administrador e o sistema nunca fica sem administrador ativo.
- Limite de 5 cadastros por hora por endereço e de 10 falhas de login por 15 minutos.

## Regras de negócio

- **9,6 aulas = 8 horas/semana** (aula de 50 min): é a carga integral exigida pela LDB.
- **Carga do docente** = soma, por turma, de `aulas semanais da turma ÷ nº de docentes da turma`.
- **Média anual** = média das cargas dos semestres do ano.
- **Meta individual** = 9,6 − reduções vigentes no ano (pós-graduação, cargo de gestão, outras).
- **Status**: `abaixo` (carga < meta), `acima` (carga > meta × 1,15), `dentro` (demais casos).
- **Conflitos**: mesmo docente ou mesma sala em duas aulas que se sobrepõem no mesmo dia (aulas "coladas" não conflitam).
- **Severidade**: conflitos = alta; abaixo da meta = média; acima da meta = baixa.

## Importação da planilha

Colunas do CSV (qualquer ordem; acentos e maiúsculas são ignorados):

`ano, semestre, codigo_disciplina, disciplina, turma, docentes, dia, hora_inicio, hora_fim, aulas (opcional), sala (opcional)`

- Vários docentes na mesma turma: separe por `;` ou `|` (ex.: `"Ana;Bia"`) — a carga é dividida igualmente.
- `aulas` vazio = calculado pelo horário (50 min por aula).
- Se qualquer linha tiver problema, **nada é importado** e a API devolve a lista de erros por linha.
- Fonte dos dados: arquivo local (`IMPORT_CSV_FILE`, padrão `data/exemplo_horarios.csv`) ou Google Sheets
  compartilhado por link, com `GOOGLE_SHEET_CSV_URL=https://docs.google.com/spreadsheets/d/<ID>/export?format=csv&gid=<GID>`.

## Testes

- `test/regras.test.ts`, `planilha.test.ts`, `importacao.test.ts`, `permissoes.test.ts`: lógica de negócio.
- `test/middlewares.test.ts`: `autenticar`, `exigir` e `tratarErros` do Express.
- `test/api.test.ts`: a tabela de rotas inteira com os mesmos middlewares (cadastro, aprovação, matriz de permissões por cargo...).
- `test/contratoRepositorio.ts`: as mesmas verificações valem para qualquer repositório. Rodam na memória sempre e no
  **MongoDB real** quando `MONGODB_URI_TESTE` está definida (veja o README da raiz).

## Segurança implementada

Senhas com scrypt + sal; token JWT assinado (HS256) com expiração de 8 h; cadastro com aprovação; limites de tentativas de
login e de cadastros; cargo e status conferidos no servidor a cada requisição; CORS restrito à origem do front-end; mongoose
com esquemas e `enum`s. **Antes de publicar:** definir `JWT_SECRET`, trocar as senhas de exemplo, usar HTTPS e proteger o MongoDB
com usuário e senha.
