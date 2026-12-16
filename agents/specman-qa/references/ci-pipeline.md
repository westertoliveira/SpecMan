# Playbook: Esteira CI Real (Passo 1 Obrigatório do QA)

1. Leia os comandos reais em `.specman/steering/tech.md` e `.specman/context/project-profile.json`.
2. Execute na ordem: **lint → typecheck → build → testes unitários/integração**.
3. Verifique ausência de segredos, `.env` ou chaves privadas no `git diff`.
4. Registre comando exato, código de saída e resumo do output na seção **CI / Pipeline** do `qa-report.md`.
5. **Regra absoluta:** jamais declare `PASS` sem rodar os comandos reais. Se algum comando não puder rodar no ambiente, registre a limitação explicitamente.
