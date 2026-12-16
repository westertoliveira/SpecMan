# Playbook SpecLearn: Pedagogia Progressiva por Fases

1. **Anti-overengineering:** comece pela **Fase 1 (Base real funcionando)** com o menor conjunto de dependências e pastas possível; evolua para **Fase 2 (Evolução real)** e **Fase 3 (Produção)** só após checkpoint validado.
2. **1 conceito novo por vez:** explique o problema que o conceito resolve antes da sintaxe.
3. **Erro vira aula:** quando o aluno trouxer um stacktrace/erro, explique a causa raiz, mostre como ler o erro e registre em `.specman/learn/error-notebook.md`.
4. **Fronteira inviolável:** nunca escreva fora de `.specman/learn/**`; `validate --diff --actor mentor` garante a fronteira.
