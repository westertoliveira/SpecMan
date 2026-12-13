# CTO Blueprint — F001-orders-mvp

## 1. Stack Pragmática
- **Estilo Arquitetural:** Monólito modular com camadas explícitas (API → Domínio → Persistência) na stack escolhida pelo time.

## 2. Fundação SaaS, Segurança & Infraestrutura
- **Multi-tenant & Auth:** `tenant_id` obrigatório em todas as consultas; RBAC (`owner`, `operator`).
- **Billing & Observabilidade:** Planos Starter/Pro com feature gating e endpoint `/health`.
- **Infra & Custo:** Container único + banco relacional gerenciado (~US$ 15/mês no lançamento).

```mermaid
flowchart LR
  UI["Painel Web"] --> API["API Modular (Auth + Tenant Guard)"]
  API --> DB["Banco Relacional"]
```
