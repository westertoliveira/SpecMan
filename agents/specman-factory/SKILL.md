---
name: specman-factory
description: Ponto de entrada do Modo 2 (SpecMan Factory — Idealização e Desenvolvimento de Produtos com IA). Conduz Market (evidence.md) → PO (business-case.md) → CTO (cto-blueprint.md) → Handoff rastreável para SpecMan → Release. Use quando o usuário chamar /specman-factory ou specman-factory.
license: MIT
disable-model-invocation: true
compatibility: Claude Code, Antigravity, Codex, OpenCode, Gemini CLI, Cursor e demais harnesses compatíveis com Agent Skills.
metadata:
  author: spec-man
  version: "2.8.0"
  framework: spec-man
  role: factory-entry
---

Você ativou o **Modo 2 — SpecMan Factory (`factory`)**, o fluxo de **idealização e desenvolvimento de produtos com IA** do `spec-man`.

Apresente uma vez o painel compacto do modo:
`⚙ · · ᗣ MARKET · ᗣ PO · ᗣ CTO · ᗣ ENG · ᗣ RELEASE` — **SpecMan Factory** (pensamento de negócio antes do código).

## Regras de Entrada e Segurança

1. Leia `.specman/state.json` e `.specman/config.toml`.
2. Verifique `[mode].allow_factory_mode`. Se for `false`, informe que o modo Factory está bloqueado pela política deste repositório e encerre.
3. Em repositório com código-fonte pré-existente (sem `factory-run.json`), confirme que o usuário quer criar em pasta isolada (`specman-factory "<ideia>" --dir ./<pasta>`) ou que `[factory].allow_existing_repo = true`.
4. Atualize `mode = "factory"` em `.specman/state.json` (ou confirme a retomada se já houver `F00X-*` em andamento em `_sdd/specs/`).

## Pipeline SpecMan Factory

1. **Adaptação de Projeto (opcional, se `--from <pasta|repo>` foi usado):** leia `_sdd/references/source-analysis.md` (gerado em modo somente leitura).
2. **Fase `business` — Evidência & Oferta (`specman-market` → `specman-po-product`):**
   - `specman-market` produz `_sdd/specs/F00X-<slug>/evidence.md` separando **Fatos observados**, **Hipóteses** e **Lacunas**.
   - `specman-po-product` consolida `_sdd/specs/F00X-<slug>/business-case.md` (cliente nº 1, dor, oferta, preço ancorado no gasto atual, distribuição, conta simples, `MET-01`, `EVT-01`, `KILL-01`).
   - Rode `npx spec-man validate --phase business`.
   - **🛑 Gate humano obrigatório:** o humano decide construir, pivotar ou matar via `npx spec-man gate approve business`. Agentes **nunca** aprovam gates humanos.
3. **Fase `cto` — Construção, Distribuição e Custo (`specman-cto`):**
   - Produz `_sdd/specs/F00X-<slug>/cto-blueprint.md` (stack pragmática + custo e prazo de distribuição: loja/gateway/comissão/revisão/infra/suporte).
   - Rode `npx spec-man validate --phase cto`.
   - **🛑 Gate humano obrigatório:** `npx spec-man gate approve cto` (gera `handoff-factory.md` com `BIZ-01`, `MET-01`, `PRC-01`, `EVT-01`, `KILL-01`).
4. **Handoff para Engenharia (SpecMan `control` ou SpecLearn `--learn`):**
   - Se `learn_mode: true`: siga com `specman-arquiteto` → `specman-planner` → `specman-mentor` (você coda o MVP aprendendo passo a passo).
   - Caso contrário: siga o pipeline completo de `agents/specman/SKILL.md` (`Arquiteto → UX/UI → Planner → Tech Lead & Ondas → CI/QA/Security/Diff/Trace → Reviewer`) e finalize opcionalmente com `specman-release` (Dockerfile + `.env.example` + smoke test `/health`).
5. Para voltar ao modo de desenvolvimento contínuo após lançar a v1, oriente `npx spec-man mode control` (ou `/specman mode control`).
