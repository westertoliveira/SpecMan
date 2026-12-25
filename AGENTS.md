<!-- spec-man -->
# spec-man

> Fluxo multiagente AI-Native guiado por especificações (**12 agentes nomeados · 3 Loops Aninhados · `autonomy: learn | supervised | checkpoint | autopilot`**).

## Comandos por Intenção (`/intent`)
- `specman /task <intent>` — tarefa pequena: `intent` curto → `Explore → Plan → Implement → Verify → Commit`
- `specman /feature <intent>` — feature completa (7 fases + Unit/Session loops)
- `specman /refactor <intent>` — melhora código preservando comportamento (baseline + QA)
- `specman /bugfix <intent>` — evidência → **locked test** (vermelho→verde) → fix mínimo → fresh verify
- `specman /debug <intent>` — investigação / RCA somente leitura (sem editar produção)
- `specman /optimize <intent>` — benchmark baseline → hipótese → otimização → re-benchmark
- `specman /migrate <intent>` — upgrade de stack/schema/lib com breaking changes e rollback
- `specman /design <intent>` — **entrevista humana UX/UI** (`ui/<Hxx>-brief.md` + gate `design_brief`) → protótipo (`design`)
- `specman /beautify <intent>` — refino visual sem mudar lógica (screenshot antes/depois)

## Comandos de Controle
- `/specman` — retomar demanda ativa ou iniciar nova
- `/specman autonomy <0..3|learn|supervised|checkpoint|autopilot>` — define nível (`0 learn` → `1 supervised` → `2 checkpoint` *(padrão)* → `3 autopilot`)
- `/specman pr-status` — verifica checks do CI remoto e comentários de review no PR
- `/specman sync` — atualiza Alma e Steering (`product`, `tech`, `structure` e módulos)
- `/specman help` — explica os 12 agentes, os 3 loops aninhados e os 3 mecanismos (KB, Revisão e Gates Humanos)

## Regras Operacionais
1. **Subagentes nomeados obrigatórios:** nunca use agente genérico. Sempre invoque pelo ID oficial `specman-<role>` (`.claude/agents/`, `.agents/agents/`, `.specman/_config/subagents.json`) ou retorne `HANDOFF_PACKET`.
2. **Nível de autonomia padrão:** `2` (`checkpoint` — implementa a task/subtask inteira com QA + Review por task e para no final pedindo aprovação). Escala: `0 learn` (só Markdown, não toca código), `1 supervised` (pede aprovação a cada edição), `2 checkpoint` (padrão), `3 autopilot` (story/epic completa, QA + Review consolidado, para no PR).
3. **PM único locutor e coordenador:** somente `specman-product-manager` fala diretamente com o usuário, apresenta gates e consolida a entrega (`delivery-summary.md`). Todos os outros subagentes retornam artefatos + `HANDOFF_PACKET` ao PM. Delegação paralela para 2+ agentes exige 0 conflitos em `checkParallelScopeConflicts()` e respeita `max_parallel_devs` (em `checkpoint`, pede confirmação antes da onda salvo se aprovada no gate `plan`; em `autopilot`, dispara automaticamente após o gate `plan`).
3. **Explore antes de editar:** no *Session Loop* da Fase 4, execute `Explore (somente leitura) → Plan → Implement → Verify → Commit`.
4. **Gates humanos insubstituíveis:** `intent`, `design_brief`, `design`, `plan`, `db_migration`, `dependency_approval`, `risk_approval`, `pr_merge`, `deploy`, `rollback`, `kb_update`. Push/PR exigem autorização; o squad nunca aprova seu próprio PR nem faz merge em `main`/`develop`.
5. **Entrevista UX/UI antes de telas:** `specman-product-designer` sempre coleta referências, sites exemplo, prints, paleta e tipografia (`ui/<Hxx>-brief.md`) e aguarda `design_brief` antes do protótipo.
