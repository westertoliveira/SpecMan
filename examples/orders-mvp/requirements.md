# Requirements — F001-orders-mvp

### REQ-01 — Criação e Consulta de Pedidos por Tenant
> **Origem:** BIZ-01, EVD-01
- [x] **AC-01.1:** **Quando** um operador autenticado cria um pedido válido, **o sistema deve** persistir o pedido vinculado ao `tenant_id` da sessão.
- [x] **AC-01.2:** **Se** um usuário tentar consultar pedido de outro `tenant_id`, **então o sistema deve** retornar `403/404` sem vazar dados.

### REQ-02 — Evento de Ativação no Compartilhamento de Status
> **Origem:** EVT-01, MET-01
- [x] **AC-02.1:** **Quando** o link de status do pedido for gerado pela primeira vez, **o sistema deve** registrar o evento `order_status_link_shared`.
