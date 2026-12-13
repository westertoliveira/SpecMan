# Constitution do Projeto — SpecMan

> Regras permanentes e **verificáveis** do repositório. Tudo o que entra aqui é checado contra `validate` e enviado no contexto das tasks.

## 1. Arquitetura & Limites
- Nenhuma camada de domínio pode depender diretamente de detalhes de UI.
- Alterações em componentes compartilhados (`design-system/`, `tokens.*`) ou fluxos críticos (`auth`, `payment`, `migrations`) exigem trilha `control`.

## 2. Qualidade & Testes
- Todo bugfix exige teste de regressão reproduzindo o erro antes ou junto da correção.
- Toda migration de banco deve ser reversível (`down` ou plano de rollback testado).

## 3. Segurança & Dados
- Nunca commitar segredos, tokens ou chaves no código ou em arquivos de configuração.
- Endpoints que manipulam dados pessoais ou multi-tenant devem validar autorização/isolamento (`tenant_id`).
