# Prototipagem Interativa de Alto Nível (`claude-design` / `open-design`)

Ao gerar `.specman/features/<id>/ui/<Hxx>-preview.html`, use `.specman/templates/prototype-preview-template.html` como base e siga este padrão de acabamento.

## 1. Requisitos Técnicos do Preview

- **100% autocontido (offline-first):** HTML + CSS + JS puros em um único arquivo, sem build nem dependências obrigatórias.
- **Tipografia graciosa:** Google Fonts opcional via `<link>` com fallback de sistema (`system-ui, -apple-system, sans-serif`) para continuar impecável offline.
- **Ícones SVG inline (Lucide-style):** traço `1.75px`, `stroke-linecap="round"`, `viewBox="0 0 24 24"`. Nunca use emoji como ícone de UI dentro do artboard.
- **Tema Light & Dark reais:** defina `[data-theme="light"]` e `[data-theme="dark"]` com tokens semânticos (`--bg`, `--surface`, `--surface-elevated`, `--ink`, `--ink-muted`, `--border`, `--accent`, `--accent-soft`, `--success`, `--warning`, `--danger`).
- **3 Viewports reais:** `1440px` (desktop), `768px` (tablet) e `390px` (mobile), com `@media` ou `[data-viewport]` reorganizando grids/sidebar sem overflow horizontal.
- **4 Estados trabalhados com o mesmo cuidado da tela feliz:**
  1. `success`: dados reais/variados do domínio, hierarquia e micro-interações (`hover`, `focus-visible`, `active`).
  2. `loading`: *skeleton shimmer* espelhando exatamente a geometria da tela (respeitando `prefers-reduced-motion`).
  3. `empty`: ilustração SVG geométrica discreta + explicação útil + 1 CTA primário claro.
  4. `error`: mensagem humana orientada à solução + código/referência opcional discreta + botão *"Tentar novamente"*.

## 2. Rastreabilidade e Inspetor

- Marque cada bloco/componente relevante no artboard com `data-component="<caminho/Nome>"` e `data-origin="reused|new"`.
- Mantenha o painel lateral **Inspetor** mostrando:
  - lista de componentes **reutilizados** vs. **novos**;
  - *swatches* vivos das variáveis CSS do tema ativo;
  - direção estética escolhida e checklist WCAG AA.

## 3. Auto-Crítica Visual Obrigatória (antes de pedir `gate approve design`)

Antes de apresentar o protótipo ao humano, revise criticamente:
1. Se eu escondesse o logo/título, esta tela pareceria desenhada para **este** domínio específico ou para um template qualquer?
2. A ação primária fica óbvia em menos de 2 segundos?
3. Há algum bloco com excesso de bordas, sombras ou ruído visual que pode virar espaço negativo?
4. No viewport **mobile (`390px`)**, existe overflow horizontal, texto ilegível ou botão menor que `40px`?
5. Em **Light e Dark**, todos os textos e badges mantêm contraste **WCAG AA (`>= 4.5:1`)**?
6. Os estados `loading`, `empty` e `error` parecem parte do mesmo produto?
