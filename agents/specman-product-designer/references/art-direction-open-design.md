# Direção de Arte — Padrão `claude-design` / `open-design`

Use este guia junto de `high-craft-ui.md` antes de gerar `tokens.json`, `ui/<Hxx>-spec.md` ou `ui/<Hxx>-preview.html`. O objetivo é entregar interfaces com **ponto de vista visual claro**, nunca templates genéricos de IA.

## 1. Escolha Intencional de Estética por Domínio

Antes de escrever uma linha de CSS, escolha **uma** direção principal alinhada ao `ui/<Hxx>-brief.md` e declare-a no topo do `ui/<Hxx>-spec.md`:

| Direção | Referência mental | Tipografia (Display / Body) | Superfície & Cor | Melhor para |
| :--- | :--- | :--- | :--- | :--- |
| **Editorial Swiss** | Read.cv, Stripe Press, Notion Editorial | Serif/Grotesk forte + Sans limpa | Fundo papel/off-white `#FAF9F7`, tinta `#141413`, 1 acento cirúrgico | Conteúdo, documentação, SaaS de conhecimento |
| **Precision Dark Tooling** | Linear, Vercel, Raycast | Inter/Geist + Mono (`JetBrains Mono`) | Grafite em camadas (`#0A0A0B` → `#141416` → `#1C1C1F`), bordas `1px` translúcidas | DevTools, observabilidade, automação, AI studio |
| **Warm Tactile Craft** | Claude, Arc, Cron/Notion Calendar | Serif editorial + Sans humanista | Creme/areia `#F6F3EE`, acento terracota/âmbar `#C2653A`, sombras macias | Produtividade pessoal, educação, B2C premium |
| **High-Density Fintech / Ops** | Ramp, Mercury, Brex | Sans geométrica com `tabular-nums` | Neutro frio `#F7F8FA`, bordas finas `#E5E7EB`, semântica verde/âmbar/vermelho discreta | Financeiro, ERPs, backoffice, analytics |
| **Modern Consumer Playful** | Duolingo, Loom, Figma | Grotesk arredondada (`Plus Jakarta Sans`) | Superfícies claras, blocos de acento controlados, micro-interações táteis | Apps sociais, criadores, onboarding B2C |
| **Neo-Brutalist Utilitarian** | Gumroad, Poolside | Display bold/condensada + Mono | Contraste alto, bordas sólidas `1.5–2px`, sombra deslocada `2px 2px 0` | Produtos indie, marketplaces criativos, eventos |

## 2. Regra de Cor 60-30-10 e Tokens Semânticos

- **60% Base (Canvas/Fundo):** cor neutra respirável (`--bg`, `--surface`).
- **30% Estrutura (Navegação, Cards, Bordas, Tipografia secundária):** `--surface-elevated`, `--border`, `--ink-muted`.
- **10% Acento (Ação primária, foco, estado ativo):** `--accent` + `--accent-ink` (garantir contraste WCAG AA ≥ `4.5:1`).
- Sempre suporte **Light e Dark** quando o brief não travar em um único tema, usando tokens semânticos — **nunca** cores hardcoded soltas dentro dos componentes.

## 3. Tipografia & Hierarquia

- Use no máximo **2 famílias** (+1 `mono` para IDs, códigos, valores ou tabelas numéricas).
- Aplique `font-variant-numeric: tabular-nums` em **todos** os KPIs, preços, datas e colunas numéricas.
- Escala mínima sugerida:
  - Título de página: `24–28px`, `font-weight: 650`, `letter-spacing: -0.025em`
  - Seção: `16–18px`, `font-weight: 600`, `letter-spacing: -0.015em`
  - Corpo: `14–15px`, `line-height: 1.55`
  - Label/Metadado: `12px`, `letter-spacing: 0.01em`, cor `--ink-muted`
- Evite centralizar tudo: use alinhamento à esquerda em fluxos de trabalho, listas e formulários.

## 4. Anti-Padrões de "UI Genérica de IA" (Proibidos)

- ❌ Gradiente roxo/azul neon padrão sem relação com a marca.
- ❌ Grade simétrica automática de 3–4 cards idênticos só para preencher espaço.
- ❌ Hero marketing gigante dentro de um aplicativo operacional/dashboard.
- ❌ Sombras difusas pesadas (`0 20px 60px rgba(0,0,0,.3)`) em todo card.
- ❌ Emojis usados como ícones de interface em vez de SVGs monocromáticos (Lucide/Phosphor).
- ❌ *Lorem Ipsum*, "Usuário Exemplo", "Item 1 / Item 2", "$999.99".
- ❌ Botões primários concorrendo entre si (mantenha **1 ação primária** por tela/bloco).
