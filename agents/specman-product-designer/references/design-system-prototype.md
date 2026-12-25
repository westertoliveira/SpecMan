# Playbook: Design System, Tokens e Protótipo Interativo

## 1. Reutilização Primeiro
- Sempre verifique `.specman/design-system/components-catalog.md` antes de criar um componente novo.
- Marque no protótipo `data-component="<Nome>"` e `data-origin="reused|new"` para rastreabilidade do Frontend Engineer.

## 2. Matriz Obrigatória (4 Estados × 3 Viewports × Tema)
- **Estados:** `loading` (skeleton geométrico), `empty` (SVG minimalista + CTA claro), `error` (mensagem acionável + retry), `success` (dados reais/variados do domínio).
- **Viewports:** Mobile (`390px`), Tablet (`768px`), Desktop (`1440px`).
- **Tema:** `light` e `dark` via CSS Custom Properties semânticas (`[data-theme="light"|"dark"]`).
- **Acessibilidade (WCAG AA):** contraste ≥ 4.5:1 para texto normal, foco visível (`focus-visible`), `aria-label` em ícones, ordem lógica de `Tab` e `prefers-reduced-motion`.

## 3. MCPs de Design vs Studio HTML Autocontido
- Se houver MCP configurado (Penpot, Figma, Stitch, Pen.dev, FigCraft), sincronize frames/tokens e salve o link + resumo em `.specman/features/<id>/ui/<Hxx>-spec.md`.
- Sem MCP, gere o preview interativo em `.specman/features/<id>/ui/<Hxx>-preview.html` usando `.specman/templates/prototype-preview-template.html` e siga `references/interactive-prototype-craft.md`.
