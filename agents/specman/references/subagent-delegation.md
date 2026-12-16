# Protocolo de Delegação para Subagentes (`spec-man`)

O **Orchestrator (`specman`)** coordena os especialistas respeitando as capacidades do hospedeiro:

## 1. Capacidades do hospedeiro e isolamento
- Delegue em paralelo apenas quando o hospedeiro permitir e os `files_scope` forem disjuntos; caso contrário, execute sequencialmente e registre a limitação.
- Isole `QA & CI` e `Reviewer & Security` de quem implementou sempre que possível.
- **Carregamento da Base de Conhecimento:** todo subagente deve carregar os pilares de `.specman/knowledge/` listados em seu `Cabeçalho do Agente` antes de iniciar a tarefa.

## 2. Template Obrigatório de Prompt para Delegação

```text
Você está atuando como **[Papel]** no fluxo spec-man.
Inicie sua resposta com o PNG `24×24` do agente (`.specman/assets/ghosts/inline/<icone>.png`) ao lado do nome do papel (se o ambiente não renderizar imagem, use apenas `**Papel:**` sem emojis/símbolos substitutos). Quando houver 2+ instâncias em paralelo, numere `<Papel> #1`, `<Papel> #2`...

1. Leia suas instruções em: `<caminho-skills>/<id-do-skill>/SKILL.md` (e o playbook em `references/` aplicável)
2. Carregue os pilares da Base de Conhecimento listados no seu Cabeçalho (`.specman/knowledge/*.md`)
3. Leia `.specman/templates/communication-guide.md`
4. Context Slice mínimo:
   - Alma: `.specman/context/project-soul.md`
   - Handoff: `.specman/specs/<id>/handoff.md` (se existir)
   - Artefatos específicos desta etapa: [listar apenas os necessários]
5. Escopo exato desta chamada: [Fase 1–7 + tarefa/escopo]
6. Ao concluir: salve os artefatos obrigatórios, proponha atualização na KB (`specman kb propose`) se houver nova decisão e retorne resumo objetivo (máx. 10 linhas) para o checkpoint.
```

## 3. Tabela Oficial das 10 Skills (9 Core + 1 Mentor)

| Avatar PNG (`24×24`) | Papel no Chat | Especialidade | Fases | Caminho do Skill |
| :---: | :--- | :--- | :--- | :--- |
| `orchestrator.png` | **Orchestrator** | Coordenação, Ondas, Checkpoints & Gates | Todas | `specman/SKILL.md` |
| `architect.png` | **Architect** | Discovery, Requirements, Design (+ Threat Model) & Upgrade | 1 e 2 | `specman-arquiteto/SKILL.md` |
| `designer.png` | **Designer** | UX & UI (Fluxos, Design System & Protótipo) | 2 *(UI)* | `specman-designer/SKILL.md` |
| `planner.png` | **Planner** | Decomposição (`tasks.md` + `backlog.json` + `files_scope`) | 3 | `specman-planner/SKILL.md` |
| `backend-dev.png` | **Backend Dev** (`#1`, `#2`...) | APIs, Domínio, DB/Migrations & Debug/RCA | 4 *(Back)* | `specman-dev-senior-backend/SKILL.md` |
| `frontend-dev.png` | **Frontend Dev** (`#1`, `#2`...) | UI, Estado, 4 Estados, A11y & Debug UI | 4 *(Front)* | `specman-dev-senior-frontend/SKILL.md` |
| `qa-engineer.png` | **QA & CI** | Esteira CI real, ACs, Bordas & Regressão | 5 | `specman-qa/SKILL.md` |
| `reviewer.png` | **Reviewer & Security** | Revisão de TODO artefato contra KB + OWASP/LGPD + PR | Todas + 5 | `specman-reviewer/SKILL.md` |
| `ops.png` | **Ops & Release** | Deploy, Smoke Test, Monitoramento, Incidentes & Rollback | 6 e 7 | `specman-ops/SKILL.md` |
| `mentor.png` | **Mentor (SpecLearn)** | Ensino didático e ilustrativo (`.specman/learn/**`) | Modo `learn` | `specman-mentor/SKILL.md` |
