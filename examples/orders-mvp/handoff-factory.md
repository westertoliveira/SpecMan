# Handoff Factory → Control — F001-orders-mvp

> **Origem:** Idealização aprovada (`business` + `cto`) | **Data:** 2026-12-10

## 1. Contrato de Negócio & Evidência (Rastreável para `REQ-xx`)
- **BIZ-01 (Hipótese de negócio / monetização):** Assinatura SaaS mensal (Starter R$ 79 / Pro R$ 149) após trial de 14 dias.
- **MET-01 (Métrica de sucesso do MVP):** 5 empresas ativas criando pelo menos 20 pedidos/semana cada em 30 dias.
- **PRC-01 (Teste de preço / planos):** R$ 79/mês (Starter) e R$ 149/mês (Pro) validados em entrevistas.
- **EVT-01 (Evento de ativação / analytics):** `order_status_link_shared` disparado no primeiro compartilhamento.
- **KILL-01 (Critério de matar ou pivotar):** Menos de 2 empresas ativas após 30 dias com os 10 primeiros leads.
