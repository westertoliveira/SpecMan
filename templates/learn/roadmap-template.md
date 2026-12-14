---
demand_id: "{{DEMAND_ID}}"
session_mode: "standalone"
input_kind: "{{INPUT_KIND}}"
topic: "{{TOPIC}}"
stack: "{{STACK}}"
level: "{{LEVEL}}"
---

# Roadmap Progressivo SpecLearn — {{TOPIC}}

> **Tipo de entrada:** `{{INPUT_KIND}}` | **Stack:** `{{STACK}}` | **Nível:** `{{LEVEL}}`
> **Filosofia Anti-Overengineering:** começar pela arquitetura de empresa grande antes de dominar a base trava o aprendizado. Vamos construir um projeto real que evolui em **fases graduais**.

## Diagnóstico & Recorte Pedagógico

- **Objetivo final:** dominar `{{TOPIC}}` construindo código real do zero, passo a passo.
- **Ritmo adotado:** primeiro o básico funcionando ponta a ponta; depois adicionamos infraestrutura, persistência real e resiliência sobre o mesmo projeto.

---

## Fase 1 — Fundação Funcional *(Fase Atual)*

- **Guia completo da fase:** [`phases/phase-01/guide.md`](./phases/phase-01/guide.md)
- **O que vamos construir agora:** núcleo mínimo real e executável de `{{TOPIC}}` (ex.: 1–2 módulos/serviços se comunicando de verdade).
- **Você aprenderá:**
  - Fundamentos essenciais da stack `{{STACK}}`
  - Estrutura de camadas / organização de pastas idiomática
  - Fluxo ponta a ponta com testes reais e verificação no terminal
- **O que fica de fora nesta fase (e por quê):**
  - Ferramentas de escala prematura (mensageria complexa, orquestração pesada, cloud avançada) ficam para as fases seguintes para você dominar a base sem travar.

## Fase 2 — Evolução Real *(Próximo Passo Natural)*

- **O que entra:** banco de dados persistente, containerização (`Docker Compose`), roteamento/gateway ou integrações reais sobre o código da Fase 1.
- **Como avançar:** após concluir o checkpoint da Fase 1, rode `speclearn phase next` ou peça `/speclearn proxima fase`.

## Fase 3 — Nível Produção *(Expansão)*

- **O que entra:** mensageria/eventos, observabilidade, testes de contrato/integração, segurança e deploy automatizado.

---

## Mapa de Evolução

```mermaid
flowchart LR
    P1["Fase 1: Fundação Funcional\n(Sem overengineering)"] --> P2["Fase 2: Evolução Real\n(Persistência + Infra local)"]
    P2 --> P3["Fase 3: Produção\n(Resiliência + Deploy)"]
```
