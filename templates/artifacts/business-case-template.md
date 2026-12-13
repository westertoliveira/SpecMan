# Business Case — {{DEMAND_ID}}: {{TITLE}}

> **Modo:** SpecFactory | **Papel:** Product Owner (`specman-po-product`) | **Entrada:** `evidence.md` | **Status:** Rascunho | **Data:** {{DATE}}
> **Princípio:** humano decide modelo de negócio; agentes organizam evidência, opções e trade-offs. Nenhum papel aprova o próprio trabalho.

## 1. Cliente e Dor (`BIZ-01`)
- **Cliente nº 1 / Público-Alvo (ICP):** *(segmento, porte, contexto — quem decide a compra e quem opera)*
- **Dor central:** *(problema concreto, frequente ou caro observado em `evidence.md`)*
- **Quanto já pagam hoje e por que trocariam:** *(gasto atual ou custo da dor + motivo concreto de troca frente às alternativas)*

## 2. Posicionamento em 1 Frase
- **Posicionamento:** *(Para [cliente nº 1] que sofre com [dor], [produto] entrega [resolução] diferente de [alternativa atual] porque [diferencial verificável].)*

## 3. Oferta, Escada de Preço & Sazonalidade (`PRC-01`)
> **Regras de preço:** gratuito mostra dor e caminho · pago entrega resolução · compra por urgência pede pacote fechado por prazo · anual só com uso contínuo.
- **Modelo de monetização:** *(pacote fechado por prazo / assinatura mensal / freemium + resolução paga / usage-based)*
- **Âncora de preço (gasto atual do mercado):** *(referência explícita ao que o cliente já paga hoje ou ao preço de concorrentes em `evidence.md`)*
- **Escada de oferta e preço:**
  | Degrau / Plano | Preço | O que entrega (dor/caminho vs. resolução) | Público |
  | :--- | :--- | :--- | :--- |
  | Gratuito / Diagnóstico | R\$ 0 | Mostra a dor e o caminho | Entrada / topo |
  | Pago (Core) | R\$ ... | Entrega a resolução completa | Cliente nº 1 |
  | Avançado / Equipe | R\$ ... | Escala / uso contínuo | Contas recorrentes |
- **Plano de teste de preço:** *(como testar disposição real de pagamento fora do círculo pessoal — ex.: página de oferta com preço, pré-venda ou sinal antes de codar)*
- **Sazonalidade:** *(picos de demanda, meses fracos e impacto na escolha entre pacote fechado por prazo vs. recorrência/anual)*

## 4. Distribuição, Conta Simples & Aquisição Repetível
- **Distribuição (canal, licença e comissão):** *(onde o produto será distribuído — Web, App Store, Play Store, marketplace — incluindo licença de loja, comissão de plataforma/gateway e regras de revisão)*
- **Conta simples (quantos clientes pagam o custo mensal):** *(custo mensal fixo + variável ÷ receita líquida por cliente = N clientes para empatar o custo mensal)*
- **Aquisição repetível:** *(como chegar aos clientes de forma repetível fora do círculo pessoal — canal, rotina e custo estimado)*

## 5. Validação Assistida Antes de Código Novo
- [ ] Entrevista com cliente nº 1 focada em comportamento passado e gasto atual
- [ ] Página de oferta com preço visível
- [ ] Protótipo clicável testado com usuários reais
- [ ] Teste de preço fora do círculo pessoal
- [ ] Gate humano `business` (`npx spec-man gate approve business`)
- **Sinais de continuar:** *(ex.: clientes fora do círculo pessoal clicam em comprar, pagam sinal ou comprometem piloto pago)*
- **Sinais de matar ou pivotar:** *(ex.: apenas elogios sem pagamento, custo de distribuição inviabiliza margem, ausência de gasto/urgência atual)*

## 6. Métrica Principal, Evidência, Riscos & Kill/Pivot (`MET-01`, `EVT-01`, `KILL-01`)
- **Métrica principal (`MET-01`):** *(North Star Metric verificável do MVP)*
- **Evidência de pagamento ou uso (`EVT-01`):** *(evento concreto de pagamento, sinal ou uso real recorrente)*
- **Riscos principais e mitigação:**
  - *(Risco de demanda / distribuição / preço / execução e como mitigar)*
- **Critério objetivo de matar ou pivotar (`KILL-01`):** *(condição objetiva, prazo e número mínimo para matar ou pivotar a ideia)*

## 7. Recorte Cirúrgico do MVP (v1 vs. v2+)
### Dentro do MVP v1 (vai para construção após gate `business` e `cto`)
- [ ] Core funcional que entrega a resolução paga
- [ ] Página de oferta / pricing coerente com a seção 3
- [ ] Fluxo mínimo de entrada e entrega de valor
- [ ] Instrumentação de `MET-01` e `EVT-01`

### Fora de Escopo do MVP (fica para v2+)
- *(O que foi explicitamente cortado da v1)*
