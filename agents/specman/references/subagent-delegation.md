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
**IMPORTANTE:** Sempre inicie sua mensagem no chat com o **fantasminha do Pac-Man** do agente (PNG colorido em `.specman/assets/ghosts/<icone>.png`, com SVG equivalente ao lado; cor exclusiva do agente; `👻` apenas como fallback em terminal sem imagem) e o nome do seu papel (ex.: `![Architect](<caminho-absoluto>/.specman/assets/ghosts/architect.png) **Architect:**`). Quando houver **2 ou mais subagentes da mesma especialidade em paralelo na mesma onda**, numere `<Papel> #1`, `<Papel> #2`... (vale para qualquer especialidade: `Backend Dev #1/#2`, `Frontend Dev #1/#2`, `QA Engineer #1/#2`, `UX Design #1/#2` etc.). Nunca use apelidos pessoais antigos.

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

## 4. Tabela Oficial das 24 Skills (21 papéis + 3 pontos de entrada)

| Avatar | Papel no Chat | Especialidade | `Role` sugerido | Caminho do Skill |
| :---: | :--- | :--- | :--- | :--- |
| `orchestrator.png` | **Orchestrator** | SpecMan Core | *(sessão principal)* | `specman/SKILL.md` |
| `detective.png` | **Detective** | Discovery & Contexto | `SpecMan Detective (Discovery)` | `specman-escavador/SKILL.md` |
| `architect.png` | **Architect** | Specs (`requirements` + `design`) | `SpecMan Architect (Specs & Design)` | `specman-arquiteto/SKILL.md` |
| `planner.png` | **Planner** | Tasks & Scope (`tasks` + `subtasks`) | `SpecMan Planner (Tasks & Scope)` | `specman-planner/SKILL.md` |
| `scribber.png` | **Scribber** | Tracker Sync (Jira/Trello/Board) | `SpecMan Scribber (Tracker Sync)` | `specman-scribber/SKILL.md` |
| `tech-lead.png` | **Tech Lead** | Waves & Gate | `SpecMan Tech Lead (Waves)` | `specman-techlead/SKILL.md` |
| `ux-design.png` | **UX Design** | Flows & Wireframes | `SpecMan UX Design` | `specman-ux-design/SKILL.md` |
| `ui-design.png` | **UI Design** | Tokens & Design System | `SpecMan UI Design` | `specman-ui-design/SKILL.md` |
| `db-specialist.png` | **DB Specialist** | Schema & Migrations | `SpecMan DB Specialist` | `specman-db-specialist/SKILL.md` |
| `backend-dev.png` | **Backend Dev** (`#1`, `#2`...) | API & Domain | `SpecMan Backend Dev #N` | `specman-dev-senior-backend/SKILL.md` |
| `frontend-dev.png` | **Frontend Dev** (`#1`, `#2`...) | UI & State | `SpecMan Frontend Dev #N` | `specman-dev-senior-frontend/SKILL.md` |
| `security.png` | **Security** | AppSec / LGPD *(sob risco)* | `SpecMan Security (AppSec)` | `specman-security/SKILL.md` |
| `debugger.png` | **Debugger** | Root Cause (RCA) | `SpecMan Debugger (RCA)` | `specman-debugger/SKILL.md` |
| `qa-engineer.png` | **QA Engineer** | Tests & Edge Cases | `SpecMan QA Engineer` | `specman-qa/SKILL.md` |
| `ci-pipeline.png` | **CI / Pipeline** | Checks & Diff | `SpecMan CI / Pipeline` | `specman-ci/SKILL.md` |
| `reviewer.png` | **Reviewer** | Audit & PR | `SpecMan Reviewer` | `specman-reviewer/SKILL.md` |
| `mentor.png` | **Mentor** | Learn Guide (`_sdd/learn/**`) | `SpecMan Mentor (Learn)` | `specman-mentor/SKILL.md` |
| `speclearn.png` | **SpecLearn** | Entrada do modo Learn *(entrypoint)* | `SpecLearn (/speclearn)` | `speclearn/SKILL.md` |
| `help.png` | **Help** | Guia em linguagem simples | `SpecMan Help Guide` | `specman-help/SKILL.md` |
| `specman-factory.png` | **SpecMan Factory** | Entrada do modo Factory *(entrypoint)* | `SpecMan Factory` | `specman-factory/SKILL.md` |
| `market.png` | **Market** | Challenger *(SpecFactory)* | `SpecFactory Market` | `specman-market/SKILL.md` |
| `product-owner.png` | **Product Owner** | Product / SaaS *(SpecFactory)* | `SpecFactory Product Owner` | `specman-po-product/SKILL.md` |
| `cto.png` | **CTO** | Tech / Infra *(SpecFactory)* | `SpecFactory CTO` | `specman-cto/SKILL.md` |
| `release.png` | **Release** | DevOps / MVP *(SpecFactory)* | `SpecFactory Release` | `specman-release/SKILL.md` |
