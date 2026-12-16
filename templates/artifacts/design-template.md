# Design — {{DEMAND_ID}}: {{TITLE}}

> **Status:** Rascunho (aguardando Review Loop + Gate humano) | **Data:** {{DATE}} | **Steering:** `.specman/steering/{product,tech,structure}.md`

## 1. Problema & Requisitos Consolidados
- **Problema:** *(em 2-3 linhas, qual dor estamos resolvendo na prática)*
- **Stack / Decisões alinhadas:** ...
- **Dentro do escopo (MVP):** ...
- **Fora do escopo agora:** ...

## 2. Arquitetura & Fluxo
> Como esta feature se encaixa na arquitetura atual (espelhando os módulos vizinhos em `project-soul.md`).

```mermaid
flowchart LR
    U["Usuário / Cliente"] --> API["Controller / Rota"]
    API --> SVC["Service / Caso de Uso"]
    SVC --> DB["Repositório / Banco"]
```

## 3. Estrutura de Pastas
```text
projeto/
├── src/
│   ├── modulo/
│   └── ...
└── tests/
```

## 4. Banco de Dados & Migrations (`DB Specialist` — quando aplicável)
> _Atende: REQ-01 (AC-01.1)_ | **Mudança destrutiva/crítica:** Não / Sim
- **Tabelas / Coleções afetadas:** ...
- **Índices / Constraints:** ...
- **Estratégia de rollback:** ...

## 5. Contratos de API & Backend (`Backend Dev`)
> _Atende: REQ-01 (AC-01.1, AC-01.2)_
- **Endpoints / Eventos / Interfaces:**
  - `POST /recurso` — Request / Response / Erros (`400`, `401`, `422`)
- **Arquivos-modelo (Ancoragem):** espelhar `<caminho-do-modulo-vizinho>`

## 6. UX / UI & Frontend (`UX Design` + `UI Design` + `Frontend Dev` — quando aplicável)
> _Atende: REQ-02 (AC-02.1)_
- **Estados obrigatórios:** Carregando · Vazio · Erro · Sucesso
- **Componentes reutilizados (`components-catalog.md`):** ...
- **Protótipo:** `prototypes/preview.html` (quando aplicável)

## 7. Decisões Técnicas (ADRs)
| ID | Decisão | Motivo simples | Alternativa descartada |
| :--- | :--- | :--- | :--- |
| ADR-01 | ... | ... | ... |

## 8. Pré-Review Automático (Reviewed Design Loop)
- **Consistência com `requirements.md`:** 🟢 / 🟡 / 🔴
- **Consistência com `project-soul.md` e `architecture.md`:** 🟢 / 🟡 / 🔴
- **Observações:** *(preenchido antes do Gate humano)*
