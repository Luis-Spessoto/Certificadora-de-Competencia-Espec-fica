#!/usr/bin/env bash
# Cria rótulos e tarefas iniciais no GitHub (precisa da CLI "gh" autenticada).
#   REPO=usuario/repositorio bash scripts/criar-kanban.sh
# Opcional, para já colocar as tarefas no quadro: PROJECT_NUMBER=1 OWNER=usuario
set -euo pipefail

: "${REPO:?Defina REPO=usuario/repositorio}"

criar_rotulo() { gh label create "$1" --color "$2" --description "$3" --repo "$REPO" --force >/dev/null; }

criar_rotulo "front-end" "1d76db" "Interface em React"
criar_rotulo "backend"   "5319e7" "API Express + TypeScript"
criar_rotulo "banco"     "0e8a16" "MongoDB"
criar_rotulo "docs"      "fbca04" "Documentação e vídeo"
criar_rotulo "figma"     "f9d0c4" "Prototipagem"
criar_rotulo "qualidade" "d93f0b" "Testes e CI"
criar_rotulo "tarefa"    "ededed" "Atividade planejada"
criar_rotulo "bug"       "b60205" "Algo não funciona"

tarefa() { # título | rótulos | corpo
  local url
  url=$(gh issue create --repo "$REPO" --title "$1" --label "$2" --body "$3")
  echo "Criada: $url"
  if [[ -n "${PROJECT_NUMBER:-}" && -n "${OWNER:-}" ]]; then
    gh project item-add "$PROJECT_NUMBER" --owner "$OWNER" --url "$url" >/dev/null || true
  fi
}

# ----- Figma -----
tarefa "[Figma] Protótipo de média/alta fidelidade das telas" "tarefa,figma" \
"- [ ] Landing, Login e Registro
- [ ] Painel e Docentes
- [ ] Grade, Inconsistências, Relatório, Importação e Usuários
- [ ] Link do Figma no README"

# ----- Front-end -----
tarefa "[Front] Estrutura do projeto React + Vite e rotas" "tarefa,front-end" \
"- [ ] Projeto React com Vite e react-router
- [ ] Camada de API (fetch único, token, erros)
- [ ] Hook de busca com carregando/erro"
tarefa "[Front] Telas públicas: Landing, Login e Registro" "tarefa,front-end" \
"- [ ] Botão Registrar-se no canto superior direito
- [ ] Cadastro com nome, e-mail, senha e cargo
- [ ] Mensagens de erro e de aguardando aprovação"
tarefa "[Front] Painel, Docentes e detalhe do docente" "tarefa,front-end" "- [ ] Indicadores e barras com meta
- [ ] Lista com busca e filtro
- [ ] Detalhe com reduções e grade"
tarefa "[Front] Grade, Inconsistências, Relatório e Importação" "tarefa,front-end" "- [ ] Grade com filtros
- [ ] Inconsistências por severidade
- [ ] Relatório anual com exportação CSV
- [ ] Importação com histórico"
tarefa "[Front] Usuários, Meu horário e permissões por cargo" "tarefa,front-end" "- [ ] Rotas protegidas e Acesso negado
- [ ] Menu por cargo e botão Sair ao lado do usuário
- [ ] Tela de aprovação de usuários"

# ----- Backend -----
tarefa "[Back] API Express: estrutura, middlewares e tratamento de erros" "tarefa,backend" "- [ ] Express + TypeScript
- [ ] CORS, leitor de JSON e erros padronizados"
tarefa "[Back] Autenticação JWT e permissões por cargo" "tarefa,backend" "- [ ] Hash de senha (scrypt) e token
- [ ] Tabela de permissões por cargo
- [ ] Limite de tentativas de login"
tarefa "[Back] Cadastro com aprovação da Comissão" "tarefa,backend" "- [ ] Registro pendente
- [ ] Aprovar/recusar/trocar cargo
- [ ] Travas de segurança (último administrador)"
tarefa "[Back] Regras de negócio: carga, meta, status e conflitos" "tarefa,backend" "- [ ] 9,6 aulas = 8 h (LDB)
- [ ] Divisão da carga entre docentes
- [ ] Reduções (pós-graduação e gestão)
- [ ] Conflitos de horário e de sala"
tarefa "[Back] Importação da planilha (CSV / Google Sheets)" "tarefa,backend" "- [ ] Validação com erro por linha
- [ ] Importar duas vezes sem duplicar
- [ ] Validar com a planilha real do DACOM"

# ----- Banco -----
tarefa "[Banco] Modelagem do MongoDB" "tarefa,banco" "- [ ] Coleções: usuarios, docentes, turmas, inconsistencias, importacoes
- [ ] Reduções embutidas no docente; aulas embutidas na turma
- [ ] Índices (e-mail único, nome do docente)"
tarefa "[Banco] Repositório MongoDB (Mongoose) e seed" "tarefa,banco" "- [ ] Implementação do repositório
- [ ] Teste de contrato contra o MongoDB
- [ ] Dados de exemplo"

# ----- Qualidade e documentação -----
tarefa "[Qualidade] Testes automatizados e CI" "tarefa,qualidade" "- [ ] Testes de regras, API e repositório
- [ ] GitHub Actions rodando typecheck e testes"
tarefa "[Docs] Documentação da Fase 2 e vídeo" "tarefa,docs" "- [ ] Evidências por integrante (commits, PRs, cards)
- [ ] Vídeo coletivo com todos"
tarefa "[Pendente] Validar o formato da planilha real com o prof. Lucas" "tarefa,docs" "- [ ] Pedir a planilha real
- [ ] Ajustar o importador"
