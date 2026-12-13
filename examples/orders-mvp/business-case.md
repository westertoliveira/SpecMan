# Business Case — F001-orders-mvp

> **Modo:** SpecFactory | **Papel:** Product Owner (`specman-po-product`) | **Entrada:** `evidence.md` | **Data:** 2026-12-10

## 1. Cliente e Dor (`BIZ-01`)
- **Cliente nº 1 / Público-Alvo (ICP):** Donos e operadores de pequenas distribuidoras (5 a 25 funcionários) que hoje operam com planilhas e WhatsApp.
- **Dor central:** Conferência manual (~6h/semana) e extravio/duplicidade de pedidos enviados por mensagem.
- **Quanto já pagam hoje e por que trocariam:** Já gastam ~R$ 900/mês em retrabalho ou R$ 350–900/mês em ERPs subutilizados; trocariam por setup em 5 minutos com link público de status sem treinamento longo.

## 2. Posicionamento em 1 Frase
- **Posicionamento:** Para pequenas distribuidoras que perdem pedidos entre WhatsApp e planilhas, o Orders MVP centraliza pedidos com link de status em tempo real por uma fração do preço e complexidade de um ERP.

## 3. Oferta, Escada de Preço & Sazonalidade (`PRC-01`)
- **Modelo de monetização:** Diagnóstico gratuito + assinatura mensal paga (uso contínuo semanal).
- **Âncora de preço (gasto atual do mercado):** Ancorado em ERPs tradicionais (R$ 350–900/mês) e ~R$ 900/mês de retrabalho manual coletados em `evidence.md`.
- **Escada de oferta e preço:**
  | Plano | Preço | Entrega | Público |
  | :--- | :--- | :--- | :--- |
  | Diagnóstico (Gratuito) | R\$ 0 | Planilha de diagnóstico de extravios (mostra dor e caminho) | Entrada |
  | Starter (Pago) | R\$ 79/mês | Painel de pedidos + link de status em tempo real (resolução) | Distribuidora até 10 funcionários |
  | Pro (Pago) | R\$ 149/mês | Multi-operador + histórico + alertas | Distribuidora 10–25 funcionários |
- **Plano de teste de preço:** Publicar página de oferta com preço (R$ 79 / R$ 149), testar protótipo clicável e cobrar sinal/piloto de 10 distribuidoras fora do círculo pessoal antes de codar.
- **Sazonalidade:** Demanda contínua durante todo o ano com pico em novembro–dezembro; cobrança mensal na entrada e anual oferecida apenas após 90 dias de uso contínuo comprovado.

## 4. Distribuição, Conta Simples & Aquisição Repetível
- **Distribuição (canal, licença e comissão):** Web direto (licença de loja R$ 0, sem revisão de loja); comissão de gateway PIX/cartão ~3% + R$ 0,49 por cobrança.
- **Conta simples (quantos clientes pagam o custo mensal):** Custo mensal estimado de ~R$ 150 (infra ~R$ 85 + domínio/e-mail ~R$ 65); receita líquida Starter ~R$ 76/cliente → **2 clientes pagantes empatam o custo mensal**.
- **Aquisição repetível:** Parceria com contadores regionais e abordagem direta em associações/grupos locais de distribuidoras (meta: 10 demonstrações/semana).

## 5. Validação Assistida Antes de Código Novo
- [x] Entrevista com cliente nº 1 sobre comportamento passado e gasto atual
- [x] Página de oferta com preço visível
- [x] Protótipo clicável testado com usuários reais
- [x] Teste de preço fora do círculo pessoal
- [x] Gate humano `business`
- **Sinais de continuar:** Pelo menos 3 distribuidoras fora do círculo pessoal aceitam piloto pago a R$ 79–149/mês.
- **Sinais de matar ou pivotar:** Apenas elogios sem adesão paga ou exigência imediata de NF-e completa para usar.

## 6. Métrica Principal, Evidência, Riscos & Kill/Pivot (`MET-01`, `EVT-01`, `KILL-01`)
- **Métrica principal (`MET-01`):** 5 empresas ativas criando pelo menos 20 pedidos/semana cada em 30 dias.
- **Evidência de pagamento ou uso (`EVT-01`):** Pagamento confirmado do primeiro ciclo ou compartilhamento semanal recorrente do link de status (`order_status_link_shared`).
- **Riscos principais e mitigação:**
  - Dependência de NF-e → cortar escopo explícito na página de oferta e testar demanda sem emissão fiscal.
- **Critério objetivo de matar ou pivotar (`KILL-01`):** Menos de 2 empresas ativas pagantes após 30 dias de onboarding assistido com os 10 primeiros leads.

## 7. Recorte MVP
- [x] Criação e acompanhamento de pedidos isolados por empresa (`tenant_id`)
- [x] Link público somente-leitura de status do pedido
- [ ] Emissão fiscal NF-e (fora de escopo do MVP — v2+)
