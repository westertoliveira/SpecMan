# Handoff Factory → Control — F001-orders-mvp

> **Origem:** Idealização aprovada (`business` + `cto`) | **Data:** 2026-12-10

## 1. Contrato de Negócio & Evidência (Rastreável para `REQ-xx`)
- **BIZ-01 (Cliente e dor):** Donos e operadores de pequenas distribuidoras (5 a 25 funcionários) — perdem pedidos entre WhatsApp e planilhas (~6h/semana de retrabalho).
- **MET-01 (Métrica principal):** 5 empresas ativas criando pelo menos 20 pedidos/semana cada em 30 dias.
- **PRC-01 (Preço testado):** Starter R$ 79/mês e Pro R$ 149/mês ancorados em ERPs (R$ 350–900/mês), validados via página de oferta e pré-venda fora do círculo pessoal.
- **EVT-01 (Evidência de pagamento ou uso):** Pagamento confirmado do primeiro ciclo ou compartilhamento semanal recorrente do link de status (`order_status_link_shared`).
- **KILL-01 (Critério de matar ou pivotar):** Menos de 2 empresas ativas pagantes após 30 dias com os 10 primeiros leads.

## 2. Decisões Técnicas & Distribuição Aprovadas (`cto-blueprint.md`)
- **Stack & Arquitetura:** Monólito modular (API → Domínio → Persistência) com `tenant_id` e RBAC.
- **Custo & Prazo de Distribuição:** Web direto (R$ 0 licença, 0 dias revisão loja, 2 dias KYC gateway, comissão 2,99% + R$ 0,49, infra ~R$ 150/mês, suporte ~3h/semana).
- **Infraestrutura & Deploy:** Docker / Fly.io

## 3. Regra de Rastreabilidade no SpecMan Control
- Todo `REQ-xx` em `requirements.md` declara `Origem:` (`BIZ-01`, `MET-01`, `PRC-01`, `EVT-01`, `KILL-01`, `EVD-xx` ou decisão humana registrada).
- **Feature sem origem volta para decisão humana** (bloqueada em `npx spec-man validate --phase requirements`).
