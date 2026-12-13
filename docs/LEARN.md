# SpecMan — Modo Learn

> *`lite` entrega rápido, `control` entrega com prova, `factory` decide o que construir, `learn` faz você aprender construindo.*

## 1. Princípio Central

**O Mentor orienta. O humano implementa. O enforcement garante.**

- O agente **`specman-mentor`** é **100% somente leitura** sobre o código-fonte do projeto.
- Ele escreve apenas em `_sdd/learn/**` e nos artefatos de especificação da demanda.
- Quem escreve código, configuração e testes é o humano.
- A solução de referência (`solution.md`) fica **lacrada com hash SHA-256** na abertura da lição e só é revelada com `npx spec-man learn solution`.

---

## 2. Como o `learn` se combina com as trilhas

| Combinação | Uso |
| :--- | :--- |
| **`lite + learn`** | Uma task pequena para praticar (bugfix, ajuste, conceito isolado): `brief.md` + `lesson.md`. |
| **`control + learn`** | Feature média/grande para aprender: `requirements.md`, `design.md`, `tasks.md` pedagógicas e uma lição por task. |
| **`factory → control --learn`** | Sequência natural para produto novo: `factory` idealiza (`evidence.md` → `PO` → `CTO` → `handoff-factory.md`) e depois `control --learn` guia você para codar o MVP que idealizou. |

---

## 3. Comandos CLI e Chat

```bash
npx spec-man start "<demanda>" --learn
npx spec-man start "<demanda>" --track control --learn --stack quarkus
npx spec-man learn status
npx spec-man learn hint [--level 1|2|3]
npx spec-man learn checkpoint --cmd "npm test"
npx spec-man learn review
npx spec-man learn solution   # revela solution.md lacrada com registro no progress.json
```

No chat: `/specman start "<demanda>" --learn`, `/specman learn status|hint|checkpoint|review|solution`.

---

## 4. Artefatos do Learn

```text
_sdd/
├── specs/<seq>-<id>/
│   ├── brief.md                 # (lite)
│   └── requirements.md · design.md · tasks.md   # (control)
└── learn/
    ├── progress.json            # estado: lição atual, dicas usadas, checkpoints, hashes
    └── <lesson-id>/
        ├── lesson.md            # anatomia em 12 seções (objetivo → conceito → passos → fixação)
        ├── hints.md             # dicas progressivas (nível 1, 2, 3)
        ├── solution.md          # solução de referência lacrada com SHA-256
        ├── review.md            # review pedagógico do diff do humano
        └── notes.md             # anotações e respostas de fixação do humano
```

---

## 5. Dicas Progressivas & Honestidade Técnica

- **Nível 0:** só a lição (`lesson.md`).
- **Nível 1 (Direção):** onde olhar e qual conceito aplicar.
- **Nível 2 (Esqueleto):** assinaturas, estrutura e configuração comentada.
- **Nível 3 (Trecho-chave):** trecho comentado explicando cada decisão.
- **Solução (`solution.md`):** gravada com hash SHA-256 na abertura para provar que não foi adaptada após o seu código; revelação exige `npx spec-man learn solution`.

> **Nota de transparência:** sem runtime próprio, o SpecMan não prova criptograficamente quem digitou cada linha; o enforcement garante escopo (`files_scope`), integridade da solução lacrada, registro de dicas/checkpoints e revisão pedagógica do diff.
