# Alma do Projeto — {{PROJECT_NAME}}

> **Regra de ouro:** Máximo de **60 linhas**. Lido por todos os agentes para manter contexto único sem queimar tokens.

## 1. Propósito e Domínio
- **O que é:** [1–2 frases simples sobre o problema que o sistema resolve e quem usa]
- **Tom / Experiência:** [ex.: B2B direto e confiável, mobile-first, tempo real]

## 2. Entidades Centrais (Esqueleto de Dados)
- **[Entidade 1]:** [papel e relação principal]
- **[Entidade 2]:** [papel e relação principal]

## 3. Decisões Fundadoras e Invariantes (Inegociáveis)
- [ex.: Isolamento estrito por `tenant_id` em toda query]
- [ex.: Nunca excluir registros financeiros fisicamente (soft delete)]
- [ex.: Validação de schema na borda antes de persistir]

## 4. Arquivos-Modelo (Golden Examples — Copiar este Padrão)
- **Backend / Domínio:** [ex.: `src/modules/orders/` — Hexagonal/Camadas, usa `DTO`/`record` e nunca expõe Entidade]
- **Testes / UI:** [ex.: `tests/orders.test.ts`, `src/components/ui/`]

## 5. Fluxos Críticos (Nunca Quebrar)
- [Fluxo 1 — ex.: Login + emissão de token]
- [Fluxo 2 — ex.: Checkout / webhook de pagamento]
