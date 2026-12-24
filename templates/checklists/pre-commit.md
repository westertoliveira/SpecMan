# Checklist Pre-Commit

- [ ] Branch segue padrão `<tipo>/<NNN>-<slug>` (ex.: `feat/001-checkout-pix`)
- [ ] Alterações restritas ao `files_scope` da task (`validate --diff`)
- [ ] Nenhum `locked_test` modificado ou teste apagado sem gate humano
- [ ] `build`, `typecheck`, `lint` e testes relevantes passaram localmente
- [ ] Nenhum segredo ou arquivo temporário/debug incluído no stage
- [ ] Mensagem de commit segue Conventional Commits + IDs (`Txx`, `AC-xx.y`)
