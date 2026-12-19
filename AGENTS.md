<!-- spec-man -->
# spec-man

> Fluxo multiagente AI-Native guiado por especificações (**12 agentes nomeados · 3 Loops Aninhados · `autonomy-level 0–6`**).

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
- `/specman autonomy <0..6>` — define nível (`0 autocomplete` → `4 spec-driven` *(padrão)* → `5 supervised-autopilot` → `6 dark-factory`)
- `/specman pr-status` — verifica checks do CI remoto e comentários de review no PR
- `/specman sync` — atualiza Alma e Steering (`product`, `tech`, `structure` e módulos)
- `/specman help` — explica os 12 agentes, os 3 loops aninhados e os 3 mecanismos (KB, Revisão e Gates Humanos)

## Regras Operacionais
1. **Subagentes nomeados obrigatórios:** nunca use agente genérico. Sempre invoque pelo ID oficial `specman-<role>` (`.claude/agents/`, `.agents/agents/`, `.specman/_config/subagents.json`) ou retorne `HANDOFF_PACKET`.
2. **Nível de autonomia padrão:** `4` (`spec-driven`). Aliases legados (`lite`, `control`, `autopilot`, `learn`) continuam aceitos.
3. **Explore antes de editar:** no *Session Loop* da Fase 4, execute `Explore (somente leitura) → Plan → Implement → Verify → Commit`.
4. **Gates humanos insubstituíveis:** `intent`, `design_brief`, `design`, `plan`, `db_migration`, `dependency_approval`, `risk_approval`, `pr_merge`, `deploy`, `rollback`, `kb_update`. Push/PR exigem autorização; o squad nunca aprova seu próprio PR nem faz merge em `main`/`develop`.
5. **Entrevista UX/UI antes de telas:** `specman-product-designer` sempre coleta referências, sites exemplo, prints, paleta e tipografia (`ui/<Hxx>-brief.md`) e aguarda `design_brief` antes do protótipo.
