# Threat Model Leve (STRIDE) — <ID>: <Título>

> **Demanda:** `<id>` · **Autor:** Security / AppSec · **Data:** <AAAA-MM-DD> · **Status:** Rascunho | Revisado
> **Escopo:** superfícies, ativos e fronteiras de confiança tocadas por esta demanda.

## 1. Ativos e Fronteiras de Confiança

| Ativo | Onde vive | Sensibilidade | Quem pode acessar |
|---|---|---|---|
| <dado/segredo> | <tabela/rota/serviço> | Alta/Média/Baixa | <papel/cliente> |

- **Fronteiras de confiança:** <ex.: navegador → API; API → banco; webhook externo → API>

## 2. Tabela STRIDE (ameaças concretas)

| Categoria | Ameaça concreta | Superfície | Mitigação verificável | Vira critério de teste? |
|---|---|---|---|---|
| Spoofing | ... | ... | ... | `AC-xx.y` / `RN-xx` |
| Tampering | ... | ... | ... | ... |
| Repudiation | ... | ... | ... | ... |
| Information Disclosure | ... | ... | ... | ... |
| Denial of Service | ... | ... | ... | ... |
| Elevation of Privilege | ... | ... | ... | ... |

## 3. LGPD / Privacidade (quando aplicável)

- **Dados pessoais coletados:** <campos>
- **Minimização:** <o que não será coletado/exibido>
- **Logs:** <o que deve ser mascarado>
- **Retenção/descarte:** <prazo e regra>

## 4. Decisões e Bloqueios

- **Bloqueadores (🔴):** <lista ou "nenhum">
- **Ressalvas (🟡):** <lista ou "nenhuma">
- **Critérios que o QA/Dev deve validar:** <lista de ACs/RNs gerados>
