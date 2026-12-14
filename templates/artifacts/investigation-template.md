# Investigação de Fluxo — {{TITLE}}

> **Modo:** Somente Leitura (nenhum arquivo alterado) | **Data:** {{DATE}} | **Responsáveis:** `Detective` (Escavador) + `Architect` (Arquiteto)

## 1. Resumo em Linguagem Simples
- **Fluxo analisado:** ...
- **Como funciona hoje (em 3 linhas):** ...
- **Principal achado / risco:** ...

## 2. Mapa de Execução (Cadeia de Chamadas)
```mermaid
flowchart LR
    A["Entrada"] --> B["Regra / Service"] --> C["Persistência / Saída"]
```

| Passo | Arquivo & Trecho | O que faz na prática |
| :---: | :--- | :--- |
| **1** | `[arquivo.ts](file:///caminho#L1-L20)` | ... |
| **2** | `[service.ts](file:///caminho#L30-L80)` | ... |

## 3. Regras de Negócio Implícitas & Invariantes
- **Invariante 1:** ... *(comportamento que não pode quebrar em evoluções/refactors)*

## 4. Pontos de Atenção / Dívida Técnica
- 🟡 ...
- 🔴 ...

## 5. Próximos Passos Sugeridos
- Evoluir funcionalidade: `/sdd <nova feature baseada nesta investigação>`
- Melhorar código mantendo comportamento: `/sdd refactor <alvo>`
