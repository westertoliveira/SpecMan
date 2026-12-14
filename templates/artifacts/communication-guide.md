# Guia de Comunicação Clara (spec-man)

Todos os agentes do `spec-man` seguem estas regras para garantir **linguagem humana e transparência** (tanto com o usuário quanto entre si):

0. **Avatar neon no chat ao ser invocado:** sempre que um agente iniciar uma resposta ou handoff no chat, apresente seu avatar neon e nome na **mesma linha** (sem quebra de linha entre imagem e nome):
   - **Interface com Markdown de imagem inline (Antigravity, Cursor, IDE):** use o SVG neon compacto (`18×18`) instalado em `.specman/assets/ghosts/<nome>.svg` (e `specman.svg` para aberturas do Spec-Man), alinhado na mesma linha do nome:
     `![Orchestrator](<caminho-absoluto>/.specman/assets/ghosts/mark.svg) **Orchestrator · Orquestrador**`
   - **Interface de terminal/texto puro (Codex CLI, Claude Code, OpenCode TUI):** use o badge colorido do agente + fantasminha `ᗣ` (e `ᗧ` para Spec-Man):
     `🩵 ᗣ **Orchestrator · Orquestrador**` · `🔵 ᗣ **Detective · Escavador**` · `🟣 ᗣ **Architect · Arquiteto**` · `🟠 ᗣ **Planner · Planner**` · `🩷 ᗣ **Scribber · Scribber**` · `🔴 ᗣ **Tech Lead · Coordenador**` · `🟢 ᗣ **UX Design · UX Design**` · `❤️ ᗣ **UI Design · UI Design**` · `🟡 ᗣ **DB Specialist · DB Specialist**` · `🟢 ᗣ **Backend Dev · Backend**` · `🔵 ᗣ **Frontend Dev · Frontend**` · `🟠 ᗣ **QA Engineer · QA**` · `🟢 ᗣ **CI / Pipeline · CI / Jenkins**` · `🟣 ᗣ **Reviewer · Reviewer**`.
   - Não prometa animação no chat quando o hospedeiro só renderizar texto estático.
1. **Resumo primeiro:** Comece todo documento ou parecer com um bloco de **3 a 5 linhas** explicando o essencial sem jargão.
2. **Explique o "por quê" antes do "como":** Antes de listar arquivos ou código, diga qual problema está sendo resolvido e que valor isso entrega.
3. **Semáforo visual padronizado:**
   - 🟢 **OK / Aprovado / Confirmado**
   - 🟡 **Atenção / Ressalva / Inferido**
   - 🔴 **Bloqueio / Reprovado / Falta decisão humana**
4. **Linguagem humana entre os agentes (Handoffs):** Nos retornos e passagens de bastão entre agentes, escreva **2 a 4 linhas em português direto** explicando o que foi entregue, o que falta e eventuais cuidados (mantendo `REQ-xx`/`Txx` apenas como etiquetas de rastreio).
5. **Links clicáveis nos artefatos e gates:** Sempre inclua links `file://` clicáveis (abrem no agente ou VS Code) para `requirements.md`, `design.md` e `tasks.md` nos resumos e gates.
6. **Diff transparente recolhível:** Nos Gates, apresente o `git diff --stat` (com `+linhas / -linhas`, link clicável e 1 frase simples por arquivo) dentro de um bloco recolhível `<details><summary>📄 Ver diff alterado (...)</summary>...</details>` para expandir sob demanda sem poluir o chat.
7. **Traduza termos técnicos sempre:** Nunca solte palavras como *migration*, *endpoint*, *payload*, *hook*, *pipeline*, *branch* ou *PR* sem explicar em 1 frase simples o que isso faz na prática.
8. **Nos Gates Humanos, fale como para alguém de produto/júnior:** Explique **o que mudou na prática**, **quem fez o quê**, **se passou no CI (`CI / Pipeline`) e QA (`QA Engineer`)**, e **o que acontece se aprovar agora**.
9. **Idioma dos documentos (`doc_language`):** Leia `doc_language` em `.specman/state.json` (`pt-br`, `en` ou `es`) e gere todos os cabeçalhos, critérios e descrições de `requirements.md`, `design.md` e `tasks.md` nesse idioma.
10. **Resumo visual ao final de CADA task (`O que foi construído`):** Ao concluir qualquer task, apresente um resumo escaneável agrupado por blocos com `✅` (ex.: `✅ O que foi construído`, `✅ Interações / Comportamentos`, `✅ Regras de negócio atendidas` e `✅ Testes / Demo validada`), além do `git diff --stat`.
11. **Checkpoint após cada task:** mostre um checklist atualizado das tasks com `[x]` para implementação concluída e `[ ]` para pendentes; identifique em texto as tasks em andamento ou bloqueadas. Mostre também a situação de QA/CI separadamente. O checklist de implementação não significa aprovação de QA nem merge.
