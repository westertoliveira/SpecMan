# Quickstart 5 Minutos — SpecMan Control (Empresas & Manutenção)

O modo **`control`** é o padrão do SpecMan para repositórios corporativos, sistemas existentes e projetos pessoais com controle rigoroso.

## 1. Instalação Segura no Repositório
```bash
# 1. Veja exatamente o que será criado/mesclado antes de gravar nada
npx @wester.toliveira/spec-man install --dry-run

# 2. Instale em modo offline/local (preserva AGENTS.md/CLAUDE.md e cria backup automático)
npx @wester.toliveira/spec-man install --yes --offline
```

## 2. Governança + `CODEOWNERS` + Branch Protection
Em `.specman/config.toml`, mantenha o modo `control` ativo e proteja os pilares da Base de Conhecimento (`.specman/knowledge/`):
```toml
[mode]
active = "control"
```

> **Importante para empresas:** a trava local em `.specman/config.toml` e o check `validate --diff` são a **primeira linha de defesa**, não a única. No repositório da empresa, proteja os arquivos de governança com **`CODEOWNERS`** e **branch protection** exigindo revisão humana e o check obrigatório da Action:
> ```text
> # .github/CODEOWNERS
> /.specman/config.toml    @org/tech-leads @org/security
> /action.yml              @org/tech-leads @org/platform
> /schemas/                @org/tech-leads
> /.github/workflows/      @org/platform
> ```
> Qualquer alteração nesses arquivos sem gate `policy` aprovado em terminal interativo é bloqueada pelo `npx @wester.toliveira/spec-man validate --diff`.

## 3. Fluxo Diário (Com Roteamento `lite` vs `control`)
1. **Triagem rápida (`specman start` ou `/specman start`):**
   ```bash
   npx @wester.toliveira/spec-man start "corrigir cor do botão salvar na tela de perfil"
   ```
   - **1 task sem risco crítico (`lite`):** cria `brief.md` único + registra em `.specman/HISTORY.md` (`#001, #002...`) + branch GitFlow → **Dev → QA → Reviewer → PR**.
   - **2+ tasks ou gatilho de risco (`control`):** ativa `Architect`, `Planner` (se >1 task) e especialistas por gatilho (`Security`, `UX/UI`, `DB`).
   - Se uma tarefa `lite` exceder `5` arquivos / `250` linhas ou tocar `auth`/`payment`/`migration`/`design-system`, o `validate --diff` **bloqueia e exige escalonamento para `control`**.
2. **Requirements → *(UX/UI se tiver frontend)* → Design → Tasks** *(na trilha `control`)*: cada fase passa por `validate --phase`.
3. **Execução:** `specman` coordena ondas dentro do `files_scope`; no gate `task` (padrão) você revisa cada tarefa antes de avançar.
4. **Hook local + CI no PR:**
   ```bash
   npx @wester.toliveira/spec-man hooks install           # valida antes de cada git push
   npx @wester.toliveira/spec-man validate --diff --strict
   npx @wester.toliveira/spec-man trace                   # gera matriz REQ -> AC -> Task -> Commit -> Gate
   ```
5. **Merge:** o squad nunca aprova o próprio PR nem faz merge em `main`/`develop`.
