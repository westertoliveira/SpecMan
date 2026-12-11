# Retomada da demanda

Leia o estado, o plano, o backlog, o handoff e as evidências em `_sdd/specs/<active_demand>/` (ou `_sdd/demands/<active_demand>/` em demandas legadas). Compare os registros e informe divergências; a presença de um arquivo não comprova aprovação ou conclusão.

- Se faltarem requisitos, design ou tasks, prepare os artefatos ausentes.
- Se o plano não estiver aprovado, apresente-o para aprovação antes de implementar.
- Se houver tarefas pendentes ou interrompidas, retome pelo último estado confirmado; não repita trabalho concluído sem necessidade.
- Depois da implementação, execute CI e QA aplicáveis, registre limitações e prepare o parecer do Reviewer.
- Solicite autorização antes de push ou abertura de PR. Após publicação, aguarde revisão e decisão humana; não aprove o próprio PR nem faça merge em `main` ou `develop`.

Mostre um resumo curto do estado, bloqueios e próxima ação. Continue se já houver autorização e nenhuma decisão estiver pendente.
