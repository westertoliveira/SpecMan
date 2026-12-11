# Spec-Man — painel para editores

Extensão de acompanhamento local para editores que implementam a API de extensões do VS Code. O painel é somente leitura: lê `.sdd-flow/state.json` e o `backlog.json` da demanda ativa, apresenta tasks detalhadas, documentos e agentes e atualiza ao observar mudanças.

## Executar para desenvolvimento

Abra `plugin/` em um editor compatível com desenvolvimento de extensões e execute **Run Extension**. Na nova janela, abra um projeto com Spec-Man instalado e selecione o ícone Spec-Man na barra lateral. Em workspaces com várias pastas, a versão inicial usa a primeira pasta local.

O plugin pode ser empacotado como VSIX com `npx @vscode/vsce package` dentro de `plugin/`. A instalação no Theia requer suporte a plugins VS Code e às APIs utilizadas; valide na versão específica. O plugin não foi publicado em um marketplace.

Execute os testes com `npm test` nesta pasta.

## Limitações

O painel não cria demandas, não sincroniza trackers, não registra checkpoints e não mostra loops sem dados persistidos. A sincronização depende dos artefatos atualizados pelo hospedeiro.

O comando **Spec-Man: Abrir chat** inicia uma sessão local do Codex app-server no workspace. Plan usa sandbox somente leitura; Code exige que o usuário aprove um turno de planejamento concluído na sessão. O usuário precisa instalar e autenticar o Codex separadamente. Esta é uma integração inicial: sessões não são retomadas entre reinícios, outras ferramentas não estão conectadas e nem todos os tipos de pergunta do Codex são suportados. Não há orquestrador de workflow, atualização automática de tasks, nem garantia de independência de revisões. A compatibilidade visual e funcional com Theia e VS Code deve ser validada em uma instância real.
