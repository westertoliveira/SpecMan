# CTO Blueprint — {{DEMAND_ID}}: {{TITLE}}

> **Modo:** SpecFactory | **Papel:** CTO (`specman-cto`) | **Entrada:** `business-case.md` aprovado | **Data:** {{DATE}}
> **Regra bloqueante:** custo e prazo de distribuição devem ser fechados **antes** do gate `cto`. Descobrir custo de distribuição depois do app pronto é bloqueado pelo processo.

## 1. Stack Pragmática Escolhida
- **Estilo Arquitetural:** Monólito modular bem estruturado (priorizando time-to-market e manutenibilidade).
- **Backend / API:** ...
- **Frontend / UI:** ...
- **Banco de Dados & Migrations:** ...
- **Testes & CI:** ...

## 2. Arquitetura & Fundação de Produção
```mermaid
flowchart LR
    WEB["Web / App + Página de Oferta"] --> API["API Modular + Auth/RBAC"]
    API --> DB["Banco Relacional (Isolamento de Dados)"]
    API --> BILL["Billing / Gateway + Webhooks Idempotentes"]
    API --> OBS["/health + Logs Estruturados"]
```

- **Isolamento / Multi-Tenant:** `tenant_id` em todas as entidades de negócio + isolamento em queries/guards (ou justificativa para single-tenant).
- **Autenticação & Segurança:** hash seguro, JWT/sessão HTTPOnly, RBAC básico (`owner`, `member`), rate limit em rotas sensíveis, conformidade LGPD.
- **Billing & Feature Gating:** planos/pacotes alinhados a `business-case.md`, webhooks idempotentes e fallback sandbox quando chaves de produção não estiverem configuradas.
- **Observabilidade:** endpoint `/health` verificando conectividade de banco, logs estruturados sem vazamento de PII/segredos.

## 3. Custo e Prazo de Distribuição (Obrigatório Antes do Gate `cto`)
> Nenhum app vai para código antes de quantificar quanto custa e quanto tempo leva colocar na mão do cliente.
- **Licença de loja / conta de publicação:** *(ex.: Apple Developer US$ 99/ano, Google Play US$ 25 único, ou Web direto R$ 0)*
- **Comissão da plataforma / gateway:** *(ex.: 15–30% loja mobile, 2,99%–4,99% + taxa fixa Stripe/MercadoPago/PIX)*
- **Revisão, aprovação e prazo de publicação:** *(ex.: 2–7 dias de revisão App Store/Play Store, verificação KYC/gateway, risco de rejeição)*
- **Infraestrutura mensal (0–100 usuários e escala):** *(hospedagem, banco, domínio, e-mail transacional, monitoramento — valor mensal estimado)*
- **Suporte e operação contínua:** *(canal de suporte, horas/semana estimadas, custos de atendimento/WhatsApp/e-mail)*
- **Alvo de Deploy:** Docker / Vercel / Railway / Fly.io / Lojas mobile

## 4. Decisões Técnicas (ADRs)
| ID | Decisão | Justificativa | Alternativa descartada |
| :--- | :--- | :--- | :--- |
| ADR-CTO-01 | ... | ... | ... |

## 5. Guardrails de Qualidade para a Engenharia
- Cobertura de testes obrigatória nas regras críticas de negócio, auth, isolamento e billing.
- Enforcement ativo via `npx spec-man validate --diff` (segredos, escopo, migrations, novas dependências, testes).
