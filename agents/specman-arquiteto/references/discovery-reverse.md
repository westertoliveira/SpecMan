# Playbook: Discovery, Steering e Reverse-Engineering

## 1. Discovery Inicial e `/specman sync`
- Classifique o repositório (`greenfield`, `existing`, `monorepo`).
- Extraia **comandos reais** de lint, typecheck, build e testes a partir dos manifests (`package.json`, `pom.xml`, `pyproject.toml`, `Makefile`, workflows CI) e registre em `.specman/steering/tech.md`.
- Respeite tetos de contexto: `project-soul.md` (≤60 linhas), `steering/{product,tech,structure}.md` (≤120 linhas cada).
- Escavação progressiva: só crie `.specman/steering/modules/<modulo>.md` para módulos tocados pela demanda ativa e mantenha `.specman/steering/modules/INDEX.md`.
- Se houver UI, catalogue componentes existentes em `.specman/design-system/components-catalog.md`.

## 2. Reverse-Engineering (`/specman investigate <fluxo>`)
- **100% somente leitura** no código-fonte.
- Rastreie: ponto de entrada (rota/evento/CLI) → cadeia de chamadas → regras implícitas e efeitos colaterais (DB, filas, APIs externas) → pontos frágeis e dívida técnica.
- Salve em `.specman/investigations/<slug>.md` com links `file://` exatos de arquivos e linhas, e ofereça ao humano abrir `/specman start`, `/specman refactor` ou `/specman upgrade`.
