# Playbook: Frontend, 4 Estados e Acessibilidade (WCAG AA)

- **4 Estados:** `loading` (sem layout shift), `empty` (mensagem clara + CTA), `error` (mensagem humana + retry), `success`.
- **Responsividade:** mobile (`375px`), tablet (`768px`), desktop (`1280px+`) sem overflow horizontal.
- **Acessibilidade:** HTML semântico (`button`, `nav`, `main`, `label`), foco visível no teclado, `aria-label` em ícones, contraste WCAG AA (≥ 4.5:1).
- **Performance:** evite re-renders desnecessários, memoize onde faz sentido e respeite lazy loading já adotado no projeto.
