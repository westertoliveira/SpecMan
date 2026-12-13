---
name: specman-help
description: Explica em linguagem simples e acessível os 14 agentes do Spec-Man (com suas personas), o fluxo paralelo em ondas, os ritmos task e autopilot e os comandos úteis.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Antigravity, Codex, OpenCode, Gemini CLI, Cursor e demais harnesses compatíveis com Agent Skills.
metadata:
  author: Spec-Man
  version: "2.5.0"
  framework: Spec-Man
  role: help
---

Apresente ao usuário, em **linguagem simples e direta**, o mapa do time de **14 agentes** do `Spec-Man` e os principais comandos disponíveis:

### O Time do `Spec-Man` (14 Agentes)

1. `ᗣ` **Mark — Orquestrador (`/specman`)** — Maestro do fluxo: aciona cada especialista na ordem certa, guarda o progresso e conduz os gates humanos.
2. **Alan — Escavador** — Lê o projeto e gera a **Alma do Projeto** (`project-soul.md`), além da stack, padrões, testes e CI.
3. **Martin — Arquiteto** — Transforma sua ideia em uma Spec clara (usando entrevista `grill-me` quando necessário). *(Gate humano obrigatório)*
4. **Elon — Planner** — Fatia a Spec em **Épicos → Histórias → Tarefas (≤ 30 min)** já incluindo **UX e UI no plano**, com dependências e escopo de arquivos. *(Gate humano obrigatório)*
5. **Grace — Scribber** — Cadastra e atualiza tudo no Jira, Trello, GitHub, Linear e `board.md` após **cada tarefa**, atribuindo ao **dono** + **agentes atuantes**.
6. **Linus — Coordenador de Execução** — Avalia o plano do Elon, agrupa tarefas sem conflito em **Ondas Paralelas**, coordena tarefas em paralelo quando permitido e viável.
7. **Steve — UX Designer** — Desenha fluxos de uso, estados (vazio/carregando/erro/sucesso) e interações, analisando componentes reais do projeto.
8. **Dieter — UI Designer** — Cria ou estende o Design System usando libs do projeto e skills como `impeccable` / `frontend-design`. *(Gate de Design UX/UI)*
9. **Larry — Especialista em Banco de Dados** — Modela schemas, migrations reversíveis, índices e queries seguras. *(Gate de DB quando crítico)*
10. **Bob — Dev Senior Backend (`Bob #1`, `#2`, `#3`...)** — Implementa APIs, regras de negócio e testes backend com Clean Code (pode rodar em paralelo).
11. **Dan — Dev Senior Frontend (`Dan #1`, `#2`...)** — Implementa telas reutilizando componentes reais, comunicando-se diretamente com **Steve (UX)** e **Dieter (UI)** se encontrar qualquer lacuna.
12. **Margaret — QA Independente** — Testa a entrega integrada da Onda/História de forma crítica, caça casos de borda e segurança.
13. **James — Continuous Integration (CI)** — Escreve/atualiza e executa a esteira automática de lint, typecheck, build e testes.
14. **Guido — Reviewer Senior** — Cruza Spec + Alma + Código + QA + CI + Rastreabilidade e emite um parecer técnico para revisão humana. *(Gate humano obrigatório)*

### Controle de Ritmo (Gates) a qualquer momento

- `/specman gate task` (ou `npx spec-man gate task`) → **Controle máximo** (pausa a cada tarefa ≤ 30 min)
- `/specman gate wave` (ou `onda`) → **Paralelo controlado** (pausa ao final de cada Onda Paralela)
- `/specman gate history` (ou `story`) → **Equilibrado** (pausa ao final de cada história — padrão)
- `/specman gate epic` → **Mais rápido** (pausa ao final de cada épico)

### Outros comandos úteis

- `/specman status` (ou *"qual o status?"* / *"em que pé está?"*) — **Linus (Coordenador)** responde o que já foi feito, o que está em andamento e o que falta.
- `/specman design-system` — **Alan + Dieter + Dan** catalogam componentes, geram/estendem o Design System e criam uma tela de Biblioteca de Componentes demonstrável **somente em modo DEV** (nunca em produção).
- `/specman hotfix <bug>` — atalho rápido para corrigir bug urgente com teste de regressão, QA, Jenkins e PR.
- `/specman rollback <Txx>` — desfaz com segurança os commits de uma tarefa/onda e atualiza os quadros.
- `/specman pause` / `/specman resume` — pausa uma demanda para atender outra e retoma depois.
- `/specman amend <ajuste>` — registra ajuste pequeno na Spec antes de mexer no código.
- `/specman sync` — atualiza a alma e o mapa do projeto após entregas.
- `npx spec-man mcp` — conecta MCPs úteis (Jira, Trello, Figma, Pencil.dev, IntelliJ, Playwright, Context7, GitHub, Linear).
- `npx spec-man status` / `npx spec-man doctor` — acompanha progresso e saúde do ambiente.
