# Convenções de Commits & Branches

## Branches por Funcionalidade
- Formato: `<tipo>/<NNN>-<slug>` (ex.: `feat/001-checkout-pix`, `fix/002-timeout-webhook`)
- Nunca faça commit/push direto em `main` ou `develop`.
- Pull Request obrigatório com CI verde e gate humano `pr_merge`.

## Commits (Conventional Commits + Rastreabilidade)
```text
<tipo>(<escopo>): <descrição curta no imperativo> [Txx / AC-xx.y]
```
Tipos permitidos:
- `feat`: nova funcionalidade
- `fix`: correção de bug
- `refactor`: melhoria interna sem mudar comportamento
- `test`: adição/ajuste de testes
- `docs`: documentação/specs
- `chore`: build, CI, manutenção

## Regras
- 1 commit limpo e atômico por tarefa concluída sempre que possível.
- Incluir IDs (`T01`, `REQ-01`, `AC-01.1`) para vínculo automático em `specman trace`.
- Nunca incluir segredos, `.env` ou alterações fora de `files_scope`.
