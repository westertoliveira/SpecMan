# Quickstart 5 Minutos — SpecMan Control (Empresas & Manutenção)

O modo **`control`** é o padrão do SpecMan para repositórios corporativos, sistemas existentes e projetos pessoais com controle rigoroso.

## 1. Instalação Segura no Repositório
```bash
# 1. Veja exatamente o que será criado/mesclado antes de gravar nada
npx spec-man install --dry-run

# 2. Instale em modo offline/local (preserva AGENTS.md/CLAUDE.md e cria backup automático)
npx spec-man install --yes --offline
```

## 2. Trava Corporativa + `CODEOWNERS` + Branch Protection
Em `.specman/config.toml`, bloqueie a ativação acidental do modo `factory`:
```toml
[mode]
active = "control"
allow_factory_mode = false
```

> **Importante para empresas:** a trava local em `.specman/config.toml` e o check `validate --diff` são a **primeira linha de defesa**, não a única. No repositório da empresa, proteja os arquivos de governança com **`CODEOWNERS`** e **branch protection** exigindo revisão humana e o check obrigatório da Action:
> ```text
> # .github/CODEOWNERS
> /.specman/config.toml    @org/tech-leads @org/security
> /action.yml              @org/tech-leads @org/platform
> /schemas/                @org/tech-leads
> /.github/workflows/      @org/platform
> ```
> Qualquer alteração nesses arquivos sem gate `policy` aprovado em terminal interativo é bloqueada pelo `npx spec-man validate --diff`.

## 3. Fluxo Diário (5 Passos)
1. Abra seu harness e digite **`/specman`** (retoma demanda em aberto ou pede a nova demanda).
2. **Requirements → *(UX/UI se tiver frontend)* → Design → Tasks:** cada fase passa por `validate --phase`.
3. **Execução:** `specman-techlead` coordena ondas dentro do `files_scope`; no gate `task` (padrão) você revisa cada tarefa antes de avançar.
4. **Hook local + CI no PR:**
   ```bash
   npx spec-man hooks install           # valida antes de cada git push
   npx spec-man validate --diff --strict
   npx spec-man trace                   # gera matriz REQ -> AC -> Task -> Commit -> Gate
   ```
5. **Merge:** o squad nunca aprova o próprio PR nem faz merge em `main`/`develop`.
