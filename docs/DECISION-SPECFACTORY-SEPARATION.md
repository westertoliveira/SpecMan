# Separação SpecMan × SpecFactory

Decisão de Wester em 2026-12-16: separar. O SpecMan fica para fluxo de desenvolvimento,
mata-se tudo de factory dentro dele, e depois cria-se um repositório próprio para a
factory.

Regra de bolso: **código existente, feature e correção, SpecMan. Produto novo e negócio,
SpecFactory.**

## 1. Por que separar

- Objetivos distintos desde o início: SpecMan é controle em projetos da empresa e próprios;
  SpecFactory é empreender e criar produtos SaaS. Um não deve sacrificar o outro.
- A main atual já removeu factory/business do código e do README, mas docs internas,
  comandos e templates ainda carregam resíduos. Separar fecha a transição com destino
  limpo para o que saiu: factory não morre, muda de casa.
- Fluxo enxuto e fábrica completa têm ritmos, gates e riscos diferentes. No mesmo repo,
  cada um vira burocracia para o outro.

## 2. SpecMan — fluxo de desenvolvimento

Para código já existente: features médias e grandes, correções pontuais, bugfix, refactor
e aprendizado codando.

### Modos e trilhas

- `lite`: correção pontual e ajuste local. Uma task, um objetivo, um critério de pronto
  testável, um `files_scope`, um PR revisável e reversível. Subtasks são checklist interno
  no `brief.md`. Recomendado automaticamente, com opção de subir para `control`.
- `control`: feature média ou grande, ou task única arriscada. Fluxo detalhado nas 7 fases
  SDLC — Requirements, Design, Planning, Implementation, Test, Deployment, Operations —
  com gates por gatilho de risco, não pedágio por fase.
- `learn`: modo combinável com `lite` e `control`. Mentor somente leitura, lição por task,
  checkpoint executável, solução de referência lacrada. O humano codifica.

Auto-escalonamento `lite → control` determinístico no `validate --diff`: mais de 5
arquivos ou 250 linhas, caminho crítico/compartilhado, nova dependência ou risco declarado.

### Squad e enforcement

- 10 agentes: Orchestrator, Architect, Designer, Planner, Backend Dev, Frontend Dev,
  QA & CI, Reviewer & Security, Ops & Release e Mentor.
- Planner fatia; Architect e Security entram por risco ou decisão difícil de reverter, não
  como pedágio.
- `validate --diff` bloqueia fora do `files_scope`, segredo, migration sem gate, KB
  alterada direto e teste apagado. Válvula legítima para teste do próprio escopo, lockfile
  de dependência aprovada e config declarada no plano.
- KB governada em três níveis: nota entra direto; regra que muda comportamento passa por
  `kb_update`; regra que muda gate/política passa por gate de risco.
- `state.json` é a fonte única de status; `tasks.md` é visão humana; OpenBot e super-board
  são espelhos, nunca donos. Desligar os espelhos não trava o fluxo local.

### O que sai do SpecMan

- Modo `factory`, comando factory, gate `business`/`cto`, evidência de negócio, templates
  de business case e agentes market/po/cto.
- Resíduos: import de arquivo deletado, `/specman-factory`, `squad --factory`, agentes
  inexistentes em templates/steps, caminhos antigos `_sdd/` versus `.specman/`.
- Docs CONTROL, CLI_REFERENCE e LEARN reescritos no modelo `lite|control` + `learn`;
  histórico antigo marcado como histórico com data, fora do caminho vivo.
- About do repo, descrição do `package.json`, badge e tabela CLI do README alinhados,
  incluindo o subcomando `specman learn`.

Critério de pronto da limpeza: buscar `factory` no repo só encontra histórico declarado e
esta decisão de separação, nenhum comando vivo.

## 3. SpecFactory — fábrica agêntica completa

Repositório próprio, criado depois que o SpecMan fechar a separação. Para produto novo e
negócio, com autonomia dentro de orçamento e evidência aprovados. Fábrica 100% autônoma
ainda não é o momento: Wester participa das decisões de negócio.

### Fluxo

1. Discovery: problema, público, concorrência, preço, distribuição.
2. Evidence: evidência obrigatória antes do gate `business` — entrevista, sinal de
   pagamento, custo de aquisição, risco regulatório e de direitos.
3. Gate `business`: decisão humana registrada, com motivo e hash do artefato aprovado.
4. Blueprint/CTO: arquitetura, stack, custo de operação, plano de MVP em fatias.
5. Construção do MVP: squad completo quando a demanda pede, paralelismo, super-board.
6. Lançamento: deploy, métricas, suporte, iteração por evidência de uso.
7. Handoff para o SpecMan: quando o produto vira código existente, feature, bugfix e
   evolução descem para o fluxo enxuto.

### O que a factory herda

- O desenho de factory/business removido do SpecMan: idealização com Market, PO e CTO,
  evidência antes do gate, templates de business e handoff rastreável.
- As lições dos projetos reais: Cabine e reescrita multi-ramo mostraram construção forte à
  frente de prova de uso. A factory nasce com negócio e distribuição antes de código de
  produto.

## 4. Núcleo compartilhado e handoff

Dois produtos, sem duplicar o motor para sempre:

- Começo simples: contrato de handoff entre os repos, sem pacote compartilhado. Extrair
  núcleo quando a duplicação doer de verdade, não antes.
- Candidatos naturais ao núcleo, quando houver dor: estado da demanda, gates com hash,
  `files_scope`, `validate --diff`, schemas e formato de handoff entre agentes.
- Handoff SpecFactory → SpecMan carrega: produto, repositório, decisões de negócio
  aprovadas, arquitetura, backlog inicial, riscos abertos e métricas que importam.
- Handoff inverso não existe: demanda de código existente nunca sobe para a factory. Se
  virar produto novo, nasce demanda nova na factory com evidência própria.

## 5. Ordem de execução

1. Fechar a limpeza do SpecMan: resíduos, docs, About, package, tabela CLI.
2. Restaurar proporcionalidade: `lite` formal, gates por gatilho, Reviewer seletivo,
   válvula do `files_scope`.
3. CI verde nas plataformas anunciadas ou matriz declarada sem windows/Node 20.
4. Bump coerente com remoção de modo, changelog da mudança, tag e GitHub Release.
5. Decidir distribuição: npm de verdade ou GitHub como canal oficial, um caminho só no
   README.
6. Provar com uso real: piloto na empresa em `control` e uma lição real do `learn`,
   medindo paradas humanas, ciclos de review e tempo até o primeiro código.
7. Só depois criar o repo da SpecFactory, importando o desenho de factory/business como
   ponto de partida, não como código vivo copiado sem revisão.

## 6. Riscos e como vigiar

- Dois repos, dois CIs, duas distribuições: aceitar o custo só porque os objetivos são
  distintos; núcleo compartilhado entra quando a duplicação aparecer em uso real.
- Confusão de qual ferramenta usar: regra de bolso no README dos dois repos.
- Factory engolir o controle de novo: nenhum gate de negócio dentro do SpecMan, nenhuma
  correção pontual dentro da factory.
- Separação virar desculpa para não fechar release: o SpecMan só está separado quando
  tiver versão, CI verde e docs sem contradição.

## 7. Decisões que ficam registradas

- SpecMan é fluxo de desenvolvimento para código existente, com `lite`, `control` e
  `learn`.
- Factory sai do SpecMan em definitivo e ganha repositório próprio depois.
- SpecFactory é para empreender e criar SaaS, com evidência antes do gate `business` e
  Wester participando da decisão de negócio.
- Produto que nasce na factory desce para o SpecMan quando vira código existente.

## 8. Emenda — Product Discovery no SpecMan (workflow `new`)

Esta emenda atualiza a regra de bolso sem desfazer a separação de repositórios.

- **SpecMan matura o produto novo até a spec:** `specman new "<ideia>"` conduz
  Product Discovery em ciclos com PM, Business Analyst e Product Designer —
  pesquisa de concorrentes/alternativas, matriz de tradeoffs, protótipo ou
  experimento, resultados e **revisão humana** (`discovery_brief`,
  `discovery_review`, `product_plan`). Só depois do plano de produto aprovado
  entram Architect, Designer, Security e Planner para a spec técnica.
- **SpecFactory continua dona do negócio:** empreendimento, modelo comercial,
  evidência de mercado e construção da fábrica agêntica permanecem fora do
  SpecMan. O SpecMan não aprova gate de negócio; aprova decisões de produto e
  de engenharia com evidência registrada.
- **Regra de bolso revisada:** código existente, feature e correção → SpecMan;
  produto novo → SpecMan para amadurecer a ideia e gerar a spec, com a
  SpecFactory responsável pelo negócio e pela evidência comercial. Um produto
  que nasce na SpecFactory continua descendo para o SpecMan quando vira código.
