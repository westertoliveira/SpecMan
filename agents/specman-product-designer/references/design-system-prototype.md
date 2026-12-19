# Playbook: Design System, Tokens e Protótipo Interativo

## 1. Reutilização Primeiro
- Sempre verifique `.specman/design-system/components-catalog.md` antes de criar um componente novo.
- Marque no protótipo `data-component="<Nome>"` e `data-origin="existing|new"` para rastreabilidade do Frontend Dev.

## 2. Matriz Obrigatória (4 Estados × 3 Viewports)
- **Estados:** `loading` (skeleton/spinner), `empty` (CTA claro), `error` (mensagem acionável + retry), `success` (dados reais/realistas).
- **Viewports:** Mobile (`375px`), Tablet (`768px`), Desktop (`1280px+`).
- **Acessibilidade (WCAG AA):** contraste ≥ 4.5:1 para texto normal, foco visível, `aria-label` em ícones, ordem lógica de `Tab`.

## 3. MCPs de Design vs HTML Local
- Se houver MCP configurado (Penpot, Figma, Stitch, Pen.dev, FigCraft), sincronize frames/tokens e salve o link + resumo em `ui/<Hxx>-ui-spec.md`.
- Sem MCP, gere o preview interativo em `.specman/specs/<id>/prototypes/<Hxx>-preview.html` com troca rápida de estados e viewports.
