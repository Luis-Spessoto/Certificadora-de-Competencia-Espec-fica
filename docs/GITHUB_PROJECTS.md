# Gerenciamento de tarefas — GitHub Projects (quadro Kanban)

O grupo organiza o trabalho em um **Project do GitHub** com layout **Board** (Kanban).
Cada tarefa é uma **Issue**; cada entrega é um **Pull Request** que fecha a Issue.

## 1. Criar o quadro

1. No repositório (ou na organização), abra **Projects → New project → Board**.
2. Nome sugerido: `DACOM Horários — Quadro do grupo`.
3. Colunas (campo **Status**): `Backlog` · `A fazer` · `Em andamento` · `Em revisão` · `Concluído`.
4. Campos extras: **Área** (Front-end, Backend, Banco, Docs, Figma), **Fase** (1, 2, 3) e **Responsável**.
5. Em **Workflows** do Project, ative: *Item closed → Concluído* e *Pull request merged → Concluído*.
6. Em **Settings** do Project, adicione o repositório para as Issues entrarem no quadro.

## 2. Criar as tarefas (Issues) e os rótulos

O script `scripts/criar-kanban.sh` cria os rótulos e as tarefas iniciais usando a CLI do GitHub (`gh`).

```bash
gh auth login                # uma vez
export REPO=usuario/repositorio
export PROJECT_NUMBER=1      # opcional: número do Project, para já colocar as Issues no quadro
export OWNER=usuario         # opcional: dono do Project
bash scripts/criar-kanban.sh
```

As tarefas criadas são **sugestões de planejamento**: ajustem, dividam por integrante e
**só movam para Concluído o que realmente foi feito** (com Pull Request e commits).

## 3. Fluxo de trabalho de cada tarefa

1. Pegar uma Issue em **A fazer**, atribuir a si mesmo e mover para **Em andamento**.
2. Criar a branch: `git checkout -b feature/12-tela-login` (número da Issue + resumo).
3. Commits pequenos, no padrão `tipo(escopo): descrição` (`feat(front): adiciona tela de login`).
4. Abrir o Pull Request com `Closes #12` na descrição → a Issue vai para **Em revisão**.
5. Outra pessoa revisa; o CI (GitHub Actions) precisa estar verde.
6. Ao fazer o *merge*, a Issue fecha e o cartão vai para **Concluído**.

**Definição de pronto:** funciona, tem teste (ou roteiro manual), foi revisado e a documentação foi atualizada.

## 4. Evidências para a documentação e a prova

- Print do quadro com as colunas e os cartões por integrante.
- Histórico de commits e Pull Requests (aba **Insights → Contributors** mostra quem fez o quê).
- Cada Issue concluída aponta para o Pull Request que a entregou.
