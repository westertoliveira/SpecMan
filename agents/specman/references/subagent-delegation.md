# Protocolo de Delegação para Subagentes (`spec-man`)

O **Orchestrator (`specman`)** coordena os especialistas respeitando as características de cada harness:

## 1. Capacidades do hospedeiro

Consulte as ferramentas e instruções efetivamente disponíveis. Delegue somente quando as regras do hospedeiro e do usuário permitirem. Se não houver suporte ou autorização, execute os papéis sequencialmente e informe que a revisão não foi independente. Não suponha nomes de ferramentas, isolamento ou paralelismo por causa do nome do produto.

## 2. Isolamento e paralelismo

- Execute tarefas dependentes em ordem. Paralelize tarefas prontas somente quando o hospedeiro permitir e houver isolamento ou escopos sem conflito.
- Isole QA e revisão quando possível. Nunca alegue independência quando a mesma execução tiver implementado e revisado a entrega.
- Forneça o contexto necessário, incluindo requisitos, restrições, evidências e arquivos relevantes; leia mais quando necessário.
- Reavalie dependências, escopos e falhas após cada onda.

## 3. Template Obrigatório de Prompt para Delegação

```text
Você está atuando como **[Papel]** no fluxo spec-man.
**IMPORTANTE:** Sempre inicie sua mensagem no chat com seu avatar `ᗣ` (ou SVG em `.specman/assets/ghosts/<icone>.svg` na IDE) e o nome do seu papel (ex.: `ᗣ **Architect:**`, `ᗣ **UX Design:**`, `ᗣ **Backend Dev:**`). Quando houver **2 ou mais subagentes da mesma especialidade em paralelo na mesma onda**, numere `<Papel> #1`, `<Papel> #2`... (vale para qualquer especialidade: `Backend Dev #1/#2`, `Frontend Dev #1/#2`, `QA Engineer #1/#2`, `UX Design #1/#2` etc.). Nunca use apelidos pessoais antigos.

1. Leia integralmente suas instruções em: `<caminho-skills>/<id-do-skill>/SKILL.md`
2. Leia o guia de comunicação clara em: `.specman/templates/communication-guide.md`
3. Context Slice mínimo para esta execução (leia apenas estes arquivos/trechos):
   - Alma do projeto: `_sdd/context/project-soul.md`
   - Handoff atual: `_sdd/specs/<id>/handoff.md` (se existir)
   - Tarefa / artefatos específicos desta etapa: [listar apenas os caminhos/trechos necessários]
4. Escopo exato desta chamada:
   - [Ex: Escavar projeto | Gerar Spec | Implementar T01 dentro de files_scope]
5. Ao concluir:
   - Salve os artefatos obrigatórios definidos no seu SKILL.md respeitando o teto de linhas.
   - Retorne um resumo objetivo (máx. 10 linhas) com: status/veredito, arquivos criados/alterados e próximos passos ou bloqueios.
```

## 4. Tabela Oficial dos 21 Agentes (`Papel` + `Role` + `SKILL.md`)

| Avatar | Papel no Chat | Especialidade | `Role` sugerido | Caminho do Skill |
| :---: | :--- | :--- | :--- | :--- |
| `ᗣ` | **Orchestrator** | SpecMan Core | *(sessão principal)* | `specman/SKILL.md` |
| `ᗣ` | **Detective** | Discovery & Contexto | `SpecMan Detective (Discovery)` | `specman-escavador/SKILL.md` |
| `ᗣ` | **Architect** | Specs (`requirements` + `design`) | `SpecMan Architect (Specs & Design)` | `specman-arquiteto/SKILL.md` |
| `ᗣ` | **Planner** | Tasks & Scope (`tasks` + `subtasks`) | `SpecMan Planner (Tasks & Scope)` | `specman-planner/SKILL.md` |
| `ᗣ` | **Scribber** | Tracker Sync (Jira/Trello/Board) | `SpecMan Scribber (Tracker Sync)` | `specman-scribber/SKILL.md` |
| `ᗣ` | **Tech Lead** | Waves & Gate | `SpecMan Tech Lead (Waves)` | `specman-techlead/SKILL.md` |
| `ᗣ` | **UX Design** | Flows & Wireframes | `SpecMan UX Design` | `specman-ux-design/SKILL.md` |
| `ᗣ` | **UI Design** | Tokens & Design System | `SpecMan UI Design` | `specman-ui-design/SKILL.md` |
| `ᗣ` | **DB Specialist** | Schema & Migrations | `SpecMan DB Specialist` | `specman-db-specialist/SKILL.md` |
| `ᗣ` | **Backend Dev** (`#1`, `#2`...) | API & Domain | `SpecMan Backend Dev #N` | `specman-dev-senior-backend/SKILL.md` |
| `ᗣ` | **Frontend Dev** (`#1`, `#2`...) | UI & State | `SpecMan Frontend Dev #N` | `specman-dev-senior-frontend/SKILL.md` |
| `ᗣ` | **Security** | AppSec / LGPD *(sob risco)* | `SpecMan Security (AppSec)` | `specman-security/SKILL.md` |
| `ᗣ` | **Debugger** | Root Cause (RCA) | `SpecMan Debugger (RCA)` | `specman-debugger/SKILL.md` |
| `ᗣ` | **QA Engineer** | Tests & Edge Cases | `SpecMan QA Engineer` | `specman-qa/SKILL.md` |
| `ᗣ` | **CI / Pipeline** | Checks & Diff | `SpecMan CI / Pipeline` | `specman-ci/SKILL.md` |
| `ᗣ` | **Reviewer** | Audit & PR | `SpecMan Reviewer` | `specman-reviewer/SKILL.md` |
| `ᗣ` | **Mentor** | Learn Guide (`_sdd/learn/**`) | `SpecMan Mentor (Learn)` | `specman-mentor/SKILL.md` |
| `ᗣ` | **Market** | Challenger *(SpecFactory)* | `SpecFactory Market` | `specman-market/SKILL.md` |
| `ᗣ` | **Product Owner** | Product / SaaS *(SpecFactory)* | `SpecFactory Product Owner` | `specman-po-product/SKILL.md` |
| `ᗣ` | **CTO** | Tech / Infra *(SpecFactory)* | `SpecFactory CTO` | `specman-cto/SKILL.md` |
| `ᗣ` | **Release** | DevOps / MVP *(SpecFactory)* | `SpecFactory Release` | `specman-release/SKILL.md` |
