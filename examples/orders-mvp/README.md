# Exemplo Ilustrativo — `orders-mvp` (Modo `control`, Agnóstico de Stack)

> [!NOTE]
> Este diretório é um **exemplo ilustrativo de referência** do fluxo **`control`** do SpecMan (requisitos EARS, gates com SHA-256, `validate --diff` e matriz de rastreabilidade `trace`). Os números abaixo representam um cenário simulado para demonstrar o formato dos artefatos.

## Métricas Ilustrativas de Referência
| Indicador | Valor |
| :--- | :--- |
| **Tempo total (Spec + Implementação + Review)** | `3h 10min` |
| **Custo estimado de tokens** | `~US$ 2.60` |
| **Retrabalho em gates** | `1` rodada (ajuste de critério de aceite no gate `requirements`) |
| **Defeitos encontrados antes do merge** | `2` (1 IDOR em consulta de pedido entre tenants pego pelo `specman-reviewer`; 1 arquivo fora de `files_scope` bloqueado por `validate --diff`) |
| **Defeitos pós-merge** | `0` |
| **PR resultante** | `feat/H01-orders-mvp` (aprovado por humano após CI + QA + `validate --diff --strict` + `trace`) |

## Artefatos do Exemplo
- [requirements.md](requirements.md) — requisitos `REQ-xx` com critérios `AC-xx.y` em EARS.
- [traceability.md](traceability.md) — matriz completa `REQ → AC → Task → Commit → Gate`.
