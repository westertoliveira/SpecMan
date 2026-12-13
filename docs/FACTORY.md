# Quickstart 5 Minutos — SpecFactory (Idealização de MVP com Evidência)

O modo **`factory`** ativa a **camada superior de idealização** antes do código. Ele **não** sai gerando código nem deploy autônomo sem você — ele exige **evidência de mercado** e **aprovação humana interativa em terminal** antes de entrar no fluxo normal do SpecMan.

## 1. Iniciar uma Nova Ideia em Pasta Isolada
```bash
npx spec-man factory "Controle de pedidos para pequenas distribuidoras" --dir ./orders-mvp
cd ./orders-mvp
```
*(Em repositórios com código já existente, o comando bloqueia por padrão para proteger o código atual.)*

## 2. Fase `business` — Evidência Obrigatória (`specman-market` + `specman-po-product`)
1. Abra seu harness e digite **`/specman`**.
2. **`specman-market`** conduz uma rodada com você e preenche `_sdd/specs/F001-.../evidence.md`:
   - dor observada, quem sofre, como resolve hoje e custo da dor;
   - **pelo menos 1 entrevista realizada OU 1 fonte externa verificável**;
   - concorrentes, teste de preço, primeiros 10 clientes possíveis, hipótese de monetização, métrica do MVP e **critério objetivo de matar ou pivotar**.
3. Rode `npx spec-man validate --phase business` (falha se `evidence.md` estiver vazio ou sem entrevista/fonte/critério de matar).
4. **`specman-po-product`** fecha `business-case.md` com base na evidência.
5. **Aprovação humana interativa (não forjável por agente):**
   ```bash
   npx spec-man gate approve business
   # Exige terminal interativo + digitação de "APROVAR BUSINESS"
   # Grava SHA-256 de business-case.md + evidence.md na cadeia de hash
   ```

## 3. Fase `cto` — Arquitetura & Custo (`specman-cto`)
1. Discuta stack, isolamento multi-tenant, billing, LGPD e custo com **`specman-cto`**.
2. Valide `npx spec-man validate --phase cto` e aprove em terminal interativo:
   ```bash
   npx spec-man gate approve cto
   # Gera automaticamente _sdd/specs/F001-.../handoff-factory.md
   ```

## 4. Handoff Automático para `control`
Com `business` e `cto` aprovados:
- `_sdd/specs/F001-.../handoff-factory.md` consolida `BIZ-01`, `MET-01`, `PRC-01`, `EVT-01` e `KILL-01`.
- Todo `REQ-xx` em `requirements.md` precisa declarar sua `Origem:` (validado por `validate --phase requirements` e `specman trace`).
- A partir daqui, segue exatamente o fluxo normal do **SpecMan Control** (`Arquiteto → UX/UI → Planner → Tech Lead → CI/QA/Security → PR`).
- Se editar `business-case.md`, `evidence.md` ou `cto-blueprint.md` após aprovar, o gate é **invalidado automaticamente** e exige nova aprovação.
