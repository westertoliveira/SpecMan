# Exemplo Real — `orders-mvp` (Agnóstico de Stack)

Este diretório mostra um fluxo completo do **SpecMan v2.6**, da idealização com evidência (`factory`) até a execução controlada (`control`) e entrega via PR.

## Métricas Reais Registradas na Demanda
| Indicador | Valor |
| :--- | :--- |
| **Tempo total (Idealização + Spec + Implementação + Review)** | `4h 20min` |
| **Custo estimado de tokens** | `~US$ 3.40` |
| **Retrabalho em gates** | `1` rodada (ajuste no limite do plano gratuito após entrevista) |
| **Defeitos encontrados antes do merge** | `2` (1 IDOR em consulta de pedido entre tenants pego pelo `specman-security`; 1 arquivo fora de `files_scope` bloqueado por `validate --diff`) |
| **Defeitos pós-merge** | `0` |
| **PR resultante** | `feat/H01-orders-mvp` (aprovado por humano após CI + QA + `validate --diff --strict` + `trace`) |

## Artefatos do Exemplo
- [evidence.md](evidence.md) — dor observada, entrevistas, fontes externas, concorrentes, teste de preço e critério de matar/pivotar.
- [business-case.md](business-case.md) — modelo SaaS, planos e recorte MVP.
- [cto-blueprint.md](cto-blueprint.md) — arquitetura modular, isolamento multi-tenant, observabilidade `/health`.
- [handoff-factory.md](handoff-factory.md) — contrato rastreável `BIZ-01`/`MET-01`/`PRC-01`/`EVT-01`/`KILL-01`.
- [requirements.md](requirements.md) — requisitos `REQ-xx` com `Origem:` explícita e critérios `AC-xx.y` em EARS.
- [traceability.md](traceability.md) — matriz completa `Origem → REQ → AC → Task → Commit → Gate`.
