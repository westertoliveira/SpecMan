# Playbook: Execução de Upgrade de Stack / Tecnologia

1. **Baseline verde obrigatório:** não altere manifestos antes do `QA & CI` confirmar o baseline.
2. **Gate de dependência:** respeite `require_dependency_approval` no `validate --diff` (aprovação humana registrada).
3. **Passos atômicos:** faça 1 camada por vez (deps → código/codemods → config/CI/Docker), rodando testes a cada passo.
4. **Limpeza:** remova polyfills/hacks obsoletos e documente mudanças de runtime no summary da task para o Feedback Loop.
