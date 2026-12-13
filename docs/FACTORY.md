# SpecFactory — Idealização de Produto com Pensamento de Negócio

O modo **`factory`** ativa a **camada superior de idealização** antes de escrever código. Seu objetivo não é construir uma fábrica 100% autônoma — **fábrica 100% autônoma não é objetivo**.

## 1. Tese: Pensamento de Negócio Antes do Código

Antes de abrir o editor ou gerar código novo, o processo responde sete perguntas objetivas:

1. **Para quem é** (cliente nº 1 concreto, não público genérico);
2. **Qual dor real resolve** (frequente, urgente ou cara);
3. **Quanto já pagam hoje** (em dinheiro, horas perdidas ou erro evitável);
4. **Por que trocariam** a alternativa atual (planilha, WhatsApp, serviço manual, concorrente);
5. **Como chega até eles** (canal de aquisição repetível fora do círculo pessoal);
6. **Quanto custa distribuir** (licença de loja, comissão, revisão, infraestrutura e suporte);
7. **O que faz matar ou pivotar a ideia** (critério objetivo com número e prazo).

**Princípio de governança:** **o humano decide o modelo de negócio** (construir, pivotar ou matar). Os agentes organizam evidência, opções e trade-offs.

---

## 2. Papéis, Artefatos e Separação de Responsabilidades

| Papel | Artefato | Responsabilidade |
| :--- | :--- | :--- |
| **Market (`specman-market`)** | `evidence.md` | Quem sofre, quem já cobra e quanto — separando **Fatos observados**, **Hipóteses** e **Lacunas**. |
| **Product Owner (`specman-po-product`)** | `business-case.md` | Oferta, posicionamento em 1 frase, escada de preço ancorada no gasto atual, sazonalidade, distribuição, conta simples, aquisição, riscos, métrica e kill/pivot. |
| **CTO (`specman-cto`)** | `cto-blueprint.md` | Construção, **custo e prazo de distribuição** (licença de loja, comissão, revisão, infra e suporte) e arquitetura pragmática. |
| **Humano** | Gates `business` e `cto` | Decisão soberana em terminal interativo: **construir, pivotar ou matar**. |

**Regras invioláveis:**
- **Nenhum papel aprova o próprio trabalho.**
- **Debate entre agentes não é evidência.**
- **Gasto atual vale mais que opinião de preço.**
- **Entrevista pergunta comportamento passado** (não "você usaria isso?").
- **Elogio não é evidência.**

---

## 3. Iniciar uma Nova Ideia em Pasta Isolada

```bash
npx spec-man factory "Controle de pedidos para pequenas distribuidoras" --dir ./orders-mvp
cd ./orders-mvp

# Copiar/adaptar um projeto de referência (pasta local ou repo Git) para outra stack com Learn
npx spec-man factory --from https://github.com/org/todo-node --stack rust --learn --dir ./todo-rust
```

*(Em repositórios com código já existente, o comando bloqueia por padrão para proteger o código atual.)*

---

## 4. Fase `business` — Evidência, Oferta e Preço

### 4.1 `evidence.md` (`specman-market`)
Obrigatoriamente separado em três blocos:
- **Fatos observados:** cliente nº 1 e gasto atual, entrevistas sobre comportamento passado (ou fonte externa verificável), concorrentes com preço e data da coleta, custo de distribuição observado.
- **Hipóteses:** dor, preço e canal ainda não confirmados, âncora + plano de teste de preço, primeiros 10 clientes e hipótese de monetização.
- **Lacunas:** o que falta saber e exatamente como descobrir antes de codar.

### 4.2 `business-case.md` (`specman-po-product`)
Consolida sobre a evidência:
- Cliente nº 1 e dor (`BIZ-01`);
- Posicionamento em 1 frase;
- Oferta e escada de preço **ancorada no gasto atual do mercado** (`PRC-01`) + sazonalidade:
  - **Gratuito** mostra a dor e o caminho;
  - **Pago** entrega a resolução;
  - **Compra por urgência** pede pacote fechado por prazo;
  - **Anual** só com uso contínuo comprovado.
- Distribuição (canal, licença de loja/plataforma, comissão, revisão/gateway);
- **Conta simples:** quantos clientes pagam o custo mensal;
- Aquisição repetível fora do círculo pessoal;
- Riscos, métrica principal (`MET-01`), evidência de pagamento/uso (`EVT-01`) e critério objetivo de matar/pivotar (`KILL-01`).

### 4.3 Validação Assistida Antes de Código Novo
Antes de aprovar `business` e abrir código:
1. **Entrevista com cliente nº 1** focada em comportamento passado e gasto atual;
2. **Página de oferta com preço** visível (sem esconder valor);
3. **Protótipo clicável testado** com usuários reais;
4. **Teste de preço fora do círculo pessoal** (amigos e família não contam);
5. **Gate humano `business`:**
   ```bash
   npx spec-man validate --phase business
   npx spec-man gate approve business
   # Exige terminal interativo + digitação de "APROVAR BUSINESS"
   # Grava SHA-256 de business-case.md + evidence.md na cadeia de hash
   ```

- **Sinais de continuar:** cliente fora do círculo pessoal aceita o preço ancorado, paga sinal/piloto ou assume compromisso concreto de troca; margem sobrevive ao custo de distribuição; canal de aquisição é repetível.
- **Sinais de matar ou pivotar:** só há elogios sem dinheiro ou uso real; cliente não tem gasto atual nem urgência; comissão/licença/revisão de distribuição destrói a conta simples; não atinge `KILL-01`.

### 4.4 Bloqueios Determinísticos em `validate --phase business`
`npx spec-man validate --phase business` falha deterministicamente quando:
- `evidence.md` está ausente ou **não separa Fatos observados de Hipóteses**;
- preço está **sem âncora** no gasto atual do mercado/cliente ou **sem plano de teste**;
- **distribuição não foi declarada**;
- **métrica principal (`MET-01`) ou critério de matar/pivotar (`KILL-01`)** está ausente;
- o gate `business` foi aprovado sobre um artefato (`evidence.md` ou `business-case.md`) **alterado depois** (SHA-256 divergente).

---

## 5. Fase `cto` — Construção, Distribuição e Custo (`specman-cto`)

Antes do gate `cto`, o `cto-blueprint.md` exige explicitamente **custo e prazo de distribuição**:
- **Licença de loja / conta de publicação** (Apple, Google, marketplace ou Web direto);
- **Comissão da plataforma / gateway**;
- **Revisão e prazo de publicação** (dias de aprovação, compliance, risco de rejeição);
- **Infraestrutura mensal** (0–100 usuários e caminho de escala);
- **Suporte e operação contínua**.

> **Bloqueio de processo:** descobrir custo ou prazo de distribuição depois do app pronto é bloqueado por `npx spec-man validate --phase cto`.

```bash
npx spec-man validate --phase cto
npx spec-man gate approve cto
# Gera automaticamente _sdd/specs/F001-.../handoff-factory.md
```

---

## 6. Handoff Rastreável `factory → control`

Com os gates `business` e `cto` aprovados pelo humano:
- `_sdd/specs/F001-.../handoff-factory.md` consolida os cinco vínculos obrigatórios:
  - **`BIZ-01`** — cliente e dor;
  - **`MET-01`** — métrica principal;
  - **`PRC-01`** — preço testado;
  - **`EVT-01`** — evidência de pagamento ou uso;
  - **`KILL-01`** — critério objetivo de matar ou pivotar.
- Todo `REQ-xx` em `requirements.md` **deve declarar sua `Origem:`** (validado por `validate --phase requirements` e consolidado por `specman trace`).
- **Feature sem origem volta para decisão humana.**
- A partir daqui, segue o fluxo normal do **SpecMan Control** (`Arquiteto → UX/UI → Planner → Tech Lead → CI/QA/Security → PR`).
- Editar `evidence.md`, `business-case.md` ou `cto-blueprint.md` após aprovação invalida automaticamente o gate na cadeia SHA-256 e exige nova aprovação humana.
