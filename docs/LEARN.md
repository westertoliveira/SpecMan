# SpecLearn — Modo 2: Aprendizado Guiado Progressivo com IA

> *`SpecMan` (`control`) desenvolve em 7 Fases com Base de Conhecimento e Revisão · `SpecLearn` (`learn` / `--learn`) faz você aprender construindo, fase a fase, sem overengineering.*

## 0. Entrada Direta no SpecLearn (Projeto, Tema, Tecnologia ou Demanda)

Você não precisa abrir Jira ou GitFlow para estudar. Passe diretamente o **projeto, tema, tecnologia ou demanda** que quer aprender:

```bash
# Via binário dedicado speclearn (ou npx @wester.toliveira/spec-man --learn)
speclearn "microsserviços com Spring Boot" --stack java-spring --dir ./estudo-microsservicos
npx @wester.toliveira/spec-man --learn "REST API com Quarkus" --stack quarkus
npx @wester.toliveira/spec-man mode learn                                   # alterna o repo para SpecLearn com splash do Mentor + Pac-Man
speclearn phase                                           # lista as fases evolutivas (Fase 1 → Fase 2 → Fase 3)
speclearn phase next                                      # evolui o mesmo projeto da Fase 1 para a Fase 2!
```

No chat da IA: `/speclearn <projeto|tema|tecnologia|demanda>` ou `/specman --learn <assunto>`.

### Pedagogia Anti-Overengineering por Fases
Em vez de empilhar 4 microsserviços, Kafka, Docker e Kubernetes antes de dominar a base, o **Mentor (Professor)** cria `.specman/learn/roadmap.md` + `.specman/learn/phases/phase-01/guide.md` e apresenta a **Fase 1 completa no chat**:
1. **Recorte explícito:** *O que vamos construir agora* · *Você aprenderá* · *O que fica de fora nesta fase e por quê* (ex.: *"Sem Kafka. Sem Docker. Sem Kubernetes. Primeiro o básico."*).
2. **Pré-requisitos verificáveis:** ferramentas, versões e comandos reais (`java -version`, `mvn -version`).
3. **Componentes passo a passo:** bootstrap (ex.: `start.spring.io`), dependências explicadas, **árvore de pastas ASCII** e **código completo e limpo de cada arquivo na ordem natural de construção** (ex.: `Entity → Repository → Service → Controller → application.properties`).
4. **Teste prático ponta a ponta + Diagrama visual do fluxo** (ex.: `Order Service → Product Service → Busca produto → Retorna preço → Cria pedido`).
5. **Marco de conquista (`✅`) + Próximo passo natural** (ex.: evoluir para PostgreSQL + Docker Compose + API Gateway + Eureka na **Fase 2** via `speclearn phase next`).

---

## 1. Divisão de Papéis (Planner × Mentor × Humano)

**Planner decide o quê e em que ordem; Mentor ensina como e por quê; Humano implementa, roda checkpoint e responde fixação.**

| Papel | Responsabilidade | Onde escreve |
| :--- | :--- | :--- |
| **Planner (`specman-planner`)** | Fatia as tasks normalmente, **igual ao `control`**, com `depends_on`, ordem, `files_scope` e critério de pronto (`acceptance_criteria`). **O `learn` não muda o corte.** | `.specman/features/<id>/tasks.md`, `backlog.json` |
| **Mentor (`specman-mentor`)** | **Tutor didático** no estilo SpecLearn: explica do zero (analogias, porquê antes do como), "mastiga" cada passo (o que fazer, por quê, o que deve acontecer, como verificar), uma coisa de cada vez, checkpoints com parada e adaptação ao ritmo do aluno. Transforma cada task do Planner/fase em uma `lesson.md`, detalhando decisões, arquivo e configuração (código comentado em `.md` no `beginner` como material do aluno, esqueleto `TODO(learn)` no `guided`, enxuta com solução lacrada no `practice`). Nunca implementa pelo aluno. | **Somente `.specman/learn/**` e chat** (nunca no código do aluno) |
| **Princípios do Tutor** | Diagnóstico breve → mapa/roadmap em fases → uma fase/lesson por vez → checkpoint e **parada obrigatória** antes de avançar; em "faz por mim" ou erro, oferece dicas progressivas e transforma o erro em aula antes de dar correção pronta; nunca edita código/config/testes do aluno. | — |
| **Humano** | Implementa o código no projeto, executa o checkpoint com evidência e responde as 3 perguntas de fixação em `notes.md`. | Código-fonte, testes e `.specman/learn/<task>/notes.md` |

---

## 2. Regras do Mentor em Todos os Níveis

1. **Um conceito novo por lesson** — foco cirúrgico, sem empilhar abstrações.
2. **Comentário breve do porquê** — explica o motivo da linha e é removido quando o conceito fixa.
3. **Configuração explicada na primeira vez** — nenhuma dependência ou configuração aparece sem explicação.
4. **Erro vira aula antes de correção pronta** — primeiro diagnóstico e leitura do erro, depois ajuste.
5. **Checkpoint sem evidência não fecha lesson** — comando real executado ou evidência verificável obrigatória.
6. **Mentor escreve só em `.specman/learn/**`, nunca no código do aluno** — validado deterministicamente por `npx @wester.toliveira/spec-man validate --diff --actor mentor`.

---

## 3. Níveis de Detalhe & Templates (`templates/learn/`)

O modo Learn **não exige configuração de perfil prévia** — ele já inicia por padrão no nível **`beginner` bem detalhado** e permite ajustar o nível explicitamente por decisão humana.

| Nível | Template | Formato da Lesson |
| :--- | :--- | :--- |
| **`beginner`** *(padrão)* | `templates/learn/lesson-beginner.md` | Primeira vez na stack: **12 seções obrigatórias** bem detalhadas, passo a passo numerado e **código-fonte completo comentado em português dentro do `.md` pronto para copiar e entender**, explicando o conceito direto na tecnologia-alvo (sem paridade obrigatória com outra linguagem). |
| **`guided`** | `templates/learn/lesson-guided.md` | Mais enxuta: esqueleto com lacunas `TODO(learn)`, dicas progressivas (`hints.md`) e `solution.md` lacrada por SHA-256. |
| **`practice`** | `templates/learn/lesson-practice.md` | Enxuta: requisitos/restrições, `solution.md` lacrada por SHA-256 e foco em review forte (`review.md`). |

**Progressão por evidência com decisão humana (nunca automática):**
- O SpecMan registra evidência por lição (conceito, nível no início, dica máxima, checkpoints com evidência, fixação e tempo).
- Ele pode sugerir avançar quando houver evidência acumulada, mas **nunca** altera o nível sozinho — a troca sempre ocorre por comando explícito humano: `npx @wester.toliveira/spec-man learn level guided` (ou `beginner` / `practice`).
- O campo `profile` em `.specman/learn/progress.json` (`level`, `target_stack`, `session_minutes`, `language`) é totalmente **opcional** — arquivos antigos sem `profile` continuam válidos.

### As 12 Seções Obrigatórias de `lesson-beginner.md`
1. **Objetivo**
2. **Conceito novo**
3. **Arquivos desta task com função de cada um**
4. **Configuração explicada**
5. **Passo a passo numerado**
6. **Código completo comentado em português pronto para copiar**
7. **Como rodar**
8. **Preveja antes de rodar**
9. **Armadilhas comuns**
10. **Checkpoint com evidência**
11. **Fixação com três perguntas**
12. **Fontes oficiais**

---

## 4. Como o `learn` se combina com as trilhas

| Combinação | Uso |
| :--- | :--- |
| **`lite + learn`** | Uma task pequena para praticar (bugfix, ajuste, conceito isolado): `brief.md` + `lesson.md`. |
| **`control + learn`** | Feature média/grande para aprender: Planner fatia `tasks.md`/`backlog.json` normalmente e `specman learn generate` cria uma lesson por task em `.specman/learn/<Txx>/`. |
| **`start --from <pasta\|repo> --learn --stack <alvo>`** | **Copiar e adaptar um projeto existente para outra linguagem/stack:** inspeciona a pasta local ou repositório Git (somente leitura, gerando `.specman/references/source-analysis.md`), passa por `Architect → Planner → Mentor` e gera lessons detalhadas diretamente na tecnologia-alvo. |

---

## 5. Comandos CLI e Chat

```bash
npx @wester.toliveira/spec-man start "<demanda>" --learn --stack quarkus                  # padrão: --level beginner (bem detalhado)
npx @wester.toliveira/spec-man start "<demanda>" --learn --stack quarkus --level guided   # esqueleto TODO(learn) + hints
npx @wester.toliveira/spec-man learn level                                                # mostra nível atual e evidência acumulada
npx @wester.toliveira/spec-man learn level guided                                         # altera nível por decisão humana (nunca automático)
npx @wester.toliveira/spec-man learn generate [--task T01] [--level beginner|guided|practice]
npx @wester.toliveira/spec-man learn status
npx @wester.toliveira/spec-man learn error "<sintoma>" --cause "..." --rule "..."         # registra erro no Caderno de Erros
npx @wester.toliveira/spec-man learn hint [--level 1|2|3]
npx @wester.toliveira/spec-man learn checkpoint --cmd "npm test"                          # aprova com evidência e libera mini-desafio
npx @wester.toliveira/spec-man learn complete
npx @wester.toliveira/spec-man learn review
npx @wester.toliveira/spec-man learn solution   # revela solution.md lacrada com registro no progress.json
npx @wester.toliveira/spec-man validate --diff --actor mentor   # garante Mentor escrevendo apenas em .specman/learn/**
```

No chat: `/specman start "<demanda>" --learn [--level beginner|guided|practice]`, `/specman learn status|level|generate|error|hint|checkpoint|complete|review|solution`.

---

## 6. Artefatos do Learn (`.specman/learn/`)

```text
.specman/
├── specs/<seq>-<id>/
│   ├── brief.md                                 # (lite)
│   └── requirements.md · design.md · tasks.md · backlog.json   # (control)
└── learn/
    ├── curriculum.md            # mapa Planner Task → Lesson, conceito, nível, dependências e status
    ├── progress.json            # estado: lição atual, dicas usadas, checkpoints, hashes, erros
    ├── error-notebook.md        # caderno de erros: todo erro vira aula e é revisitado em lição nova
    ├── concept-map.md           # mapa vivo dos conceitos estudados, dependências (Mermaid) e fixação
    └── <task-id>/
        ├── lesson.md            # lesson didática em .md (revisita erro antigo + conceito + mini-desafio pós-checkpoint)
        ├── hints.md             # dicas progressivas (nível 1, 2, 3)
        ├── solution.md          # solução de referência lacrada com SHA-256 (quando o nível exigir)
        ├── review.md            # review pedagógico do diff do humano
        └── notes.md             # anotações, mini-desafio de variação e respostas das 3 perguntas de fixação
```

### Ciclo de Retenção Real (Sem Gamificação)
- **Revisão de erro antigo antes de conceito novo:** toda lesson nova busca automaticamente um erro anterior em `.specman/learn/error-notebook.md` (registrado via `learn error` ou falha de checkpoint) e o apresenta antes do conceito novo.
- **Mini-desafio de variação sem roteiro após o checkpoint:** depois que o checkpoint passa com evidência, o aluno executa uma pequena variação real sem código pronto nem passo a passo e comprova com teste antes de responder a fixação.
- **Mapa de conceitos (`concept-map.md`):** atualizado a cada geração, checkpoint e fechamento de lição (`em estudo` → `praticado` → `fixado`).

---

## 7. Validação Determinística (`npx @wester.toliveira/spec-man validate`)

No modo `learn`, `validate` falha deterministicamente quando:
- `lesson.md` no nível `beginner` não possui **Conceito novo**, **Configuração explicada** ou **Checkpoint com evidência**;
- código comentado (`beginner`), esqueleto `TODO(learn)` (`guided`) ou `solution.md` lacrada SHA-256 (`practice`) está ausente conforme o nível;
- um checkpoint está marcado como aprovado **sem evidência**;
- a lesson foi fechada (`completed`) **sem as 3 perguntas de fixação respondidas** em `notes.md`;
- o **Mentor alterou qualquer arquivo fora de `.specman/learn/**`** (`validate --diff --actor mentor`).

> **Nota de transparência:** sem runtime próprio, o SpecMan não prova criptograficamente quem digitou cada linha; o enforcement garante escopo (`files_scope`), limite de escrita do Mentor (`.specman/learn/**`), integridade da solução lacrada, evidência nos checkpoints e respostas de fixação.
