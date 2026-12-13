# Evidência de Problema & Mercado — F001-orders-mvp

> **Modo:** SpecFactory | **Papel:** Market (`specman-market`) | **Obrigatório antes do Gate `business`** | **Data:** 2026-12-10
> **Regras:** gasto atual vale mais que opinião de preço · entrevista pergunta comportamento passado · elogio não é evidência · debate entre agentes não é evidência.

## 1. Fatos Observados (`EVD-01`)
- **Dor observada:** Pequenas distribuidoras perdem pedidos enviados por mensagem e não sabem o status de separação em tempo real.
- **Quem sofre a dor (Cliente nº 1):** Donos e operadores de pequenas distribuidoras (5 a 25 funcionários).
- **Como resolve hoje:** Planilha compartilhada + mensagens soltas no WhatsApp.
- **Custo atual da dor (gasto atual do cliente nº 1):** ~6h/semana de conferência manual (~R$ 900/mês em horas perdidas) e ~4% de pedidos extraviados ou atrasados por mês.
- **Entrevistas realizadas (comportamento passado):**
  - Entrevista #1 — Carlos (Distribuidora Sul, 12 funcionários) — na última semana perdeu 5h conferindo pedidos no WhatsApp e teve 2 entregas duplicadas; já pagou R$ 420/mês em ERP antigo que abandonou por complexidade.
  - Entrevista #2 — Marina (Atacado Vale, 8 funcionários) — na última quinzena teve 3 reclamações de atraso por erro na planilha; gasta 1h/dia consolidando pedidos.
- **Fontes externas verificáveis:**
  - Relato recorrente em comunidades de gestão de PMEs (coletado em 2026-12-08) sobre retrabalho entre WhatsApp e planilhas de expedição.
- **Concorrentes (preço e data da coleta):**
  - ERPs tradicionais (R$ 350–900/mês — coletado em 2026-12-09) — complexos demais, exigem semanas de implantação.
- **Custo de distribuição observado:** Web direto sem licença de loja (R$ 0); gateway de pagamento PIX/cartão 2,99% + R$ 0,49 por transação; sem fila de revisão de loja.

## 2. Hipóteses (`EVD-02`)
- **Hipóteses de dor, preço e canal:**
  - Distribuidoras que abandonaram ERP caro aceitam pagar R$ 79–149/mês por um painel focado apenas em pedido + link de status.
  - Contadores parceiros e grupos regionais de atacado funcionam como canal repetível fora do círculo pessoal.
- **Teste de preço (âncora + plano de teste):** Ancorado no gasto atual de R$ 350–900/mês em ERPs e ~R$ 900/mês em retrabalho; plano de teste via página de oferta com preço (R$ 79 / R$ 149) + pré-venda com 10 distribuidoras fora do círculo pessoal.
- **Primeiros 10 clientes possíveis:** 10 distribuidoras locais indicadas por contadores parceiros e grupos regionais de atacado.
- **Hipótese de monetização:** Assinatura mensal (Starter R$ 79 / Pro R$ 149) com diagnóstico gratuito de gargalos e resolução paga.

## 3. Lacunas Antes de Codar (`EVD-03`)
- **Lacunas e plano de descoberta:**
  - Lacuna 1 — confirmar se distribuidoras aceitam operar sem NF-e na v1 → validar na página de oferta e protótipo clicável com 5 leads fora do círculo pessoal antes do código.

## 4. Critério de Decisão (`EVD-04`)
- **Métrica de sucesso do MVP:** 5 empresas ativas criando pelo menos 20 pedidos/semana cada em 30 dias.
- **Critério de matar ou pivotar:** Menos de 2 empresas ativas pagantes após 30 dias de onboarding assistido com os 10 primeiros leads.
