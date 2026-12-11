# Spec-Man

Spec-Man organiza a colaboração entre agentes de IA para explorar projetos, preparar especificações, planejar tarefas e acompanhar entregas. Os 14 agentes usam identidades visuais inspiradas em jogos retrô; a inteligência e as permissões vêm do hospedeiro utilizado.

> O projeto está em evolução. A CLI instala instruções e templates; coordenação, exploração, QA e integração com trackers são realizadas pelo agente hospedeiro seguindo essas instruções. A CLI não fornece, por si só, um escalonador de agentes nem conectores de sincronização.

## Instalação

Na raiz do projeto, após as mudanças desta versão estarem disponíveis no repositório remoto:

```bash
npx github:westertoliveira/SpecMan install
npx github:westertoliveira/SpecMan install --yes
```

O pacote `spec-man` ainda precisa ser publicado no npm; não presuma que um pacote existente com esse nome seja este projeto. A CLI instalada expõe `specman` e `spec-man`.

A instalação possui templates para Codex, Claude Code, Antigravity, OpenCode e outros hospedeiros. A disponibilidade de skills, subagentes, execução paralela e ferramentas depende do hospedeiro e de suas permissões. Em chats, invoque `/specman` quando houver suporte ou peça para ativar a skill `specman`.

Os diretórios `.sdd-flow/` e `_sdd/` são mantidos para compatibilidade com instalações existentes. A instalação e a ajuda da CLI mostram o painel do squad; em terminal interativo há uma animação curta, e em outros ambientes o painel é estático.

## Fluxo

1. **Descoberta:** Alan mapeia contexto, padrões, tecnologias e pontos relevantes; James e Margaret identificam comandos e padrões de validação.
2. **Especificação:** Martin prepara `requirements.md` e `design.md` com o contexto disponível.
3. **Plano:** Elon organiza `tasks.md` e `backlog.json` com tarefas, dependências, escopo e testes. A implementação começa após aprovação do plano.
4. **Execução:** Linus coordena os especialistas. Paralelismo depende das capacidades, permissões e isolamento do hospedeiro; caso contrário, o fluxo é sequencial. Grace mantém o acompanhamento local e sincroniza o tracker conforme configuração e autorização.
5. **Verificação:** James registra CI e suas limitações; Margaret verifica os critérios de aceite. Guido revisa os artefatos e o diff e apresenta parecer técnico.
6. **Entrega:** push e abertura de PR exigem autorização. O squad não aprova seu próprio PR nem faz merge em `main` ou `develop`; revisão, aprovação e decisão de merge cabem às pessoas responsáveis.

O ritmo `task` pausa após cada tarefa; `autopilot` continua até encontrar uma decisão ou autorização necessária. Revisões intermediárias de requisitos e design podem ser solicitadas conforme o risco ou as regras do projeto.

## Agentes

| Agente | Papel | Agente | Papel |
| --- | --- | --- | --- |
| Mark | Orquestrador | Alan | Escavador |
| Martin | Arquiteto | Elon | Planner |
| Grace | Scribber | Linus | Coordenador |
| Steve | UX Design | Dieter | UI Design |
| Larry | Banco de dados | Bob | Backend |
| Dan | Frontend | Margaret | QA |
| James | CI | Guido | Reviewer |

## Comandos

Na CLI: `install`, `status`, `gate`, `validate`, `doctor`, `mcp`, `add-engine`, `update` e `uninstall`. Use `specman --help` para opções. No chat, `/specman` inicia ou retoma o fluxo; também existem instruções para `status`, `investigate`, `refactor`, `hotfix`, `pause`, `resume`, `sync` e `help`. Esses comandos de chat dependem da interpretação das skills pelo hospedeiro.

O `validate` faz verificações estruturais e de referências; seu resultado não comprova a correção semântica da spec, a execução dos testes ou a qualidade da entrega. A sincronização de Jira, Trello e outros trackers depende de ferramentas externas disponíveis no hospedeiro e de autorização para escrita.

## Desenvolvimento

```bash
npm ci
npm test
```

A arquitetura de instalação e a ideia de Alma do Projeto foram inspiradas pelo [Reversa](https://github.com/sandeco/reversa). As specs seguem o fluxo de requisitos, design e tasks inspirado no [Kiro](https://kiro.dev/docs/specs/). O Spec-Man não solicita nem armazena chaves de modelos de linguagem.
