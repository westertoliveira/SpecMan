# Checklist de Acessibilidade (WCAG 2.1 AA)

- [ ] Contraste mínimo `4.5:1` (texto normal) e `3:1` (texto grande, ícones e bordas de controle)
- [ ] Navegação completa por teclado (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape`) com foco visível
- [ ] HTML semântico (`header`, `nav`, `main`, `button`, `label`) e atributos `aria-*` corretos
- [ ] Textos alternativos (`alt`) em imagens informativas e ícones decorativos com `aria-hidden`
- [ ] Formulários com labels associados, mensagens de erro descritivas e `aria-invalid`
- [ ] Respeita `prefers-reduced-motion` e funciona com zoom até `200%`
- [ ] 4 estados (`loading`, `empty`, `error`, `success`) testados nos 3 viewports (`1440`, `768`, `390`)
