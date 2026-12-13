# CTO Blueprint — F001-orders-mvp

> **Modo:** SpecFactory | **Papel:** CTO (`specman-cto`) | **Entrada:** `business-case.md` aprovado | **Data:** 2026-12-10

## 1. Stack Pragmática
- **Estilo Arquitetural:** Monólito modular com camadas explícitas (API → Domínio → Persistência) na stack escolhida pelo time.

## 2. Fundação SaaS, Segurança & Infraestrutura
- **Multi-tenant & Auth:** `tenant_id` obrigatório em todas as consultas; RBAC (`owner`, `operator`).
- **Billing & Observabilidade:** Planos Starter/Pro com feature gating e endpoint `/health`.

```mermaid
flowchart LR
  UI["Painel Web"] --> API["API Modular (Auth + Tenant Guard)"]
  API --> DB["Banco Relacional"]
```

## 3. Custo e Prazo de Distribuição (Obrigatório Antes do Gate `cto`)
- **Licença de loja / conta de publicação:** Web direto — R$ 0 (sem taxa Apple/Google).
- **Comissão da plataforma / gateway:** Gateway PIX/cartão 2,99% + R$ 0,49 por cobrança.
- **Revisão e prazo de publicação:** Deploy web imediato (0 dias de revisão de loja; 2 dias úteis para aprovação KYC do gateway).
- **Infraestrutura mensal (0–100 usuários):** Container único + banco relacional gerenciado (~US$ 15/mês · ~R$ 85/mês) + domínio/e-mail (~R$ 65/mês).
- **Suporte e operação contínua:** Canal WhatsApp/e-mail direto do fundador (~3h/semana nos primeiros 10 clientes).
- **Alvo de Deploy:** Docker / Fly.io
