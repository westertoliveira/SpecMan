export interface PolicyBlockOptions {
  outputFolder?: string;
  gateMode?: string;
  gitStrategy?: string;
}

export function renderPolicyBlock({
  outputFolder = '.specman',
  gateMode = 'task',
  gitStrategy = 'story',
}: PolicyBlockOptions = {}): string {
  return [
    '### Regras operacionais do Spec-Man (`/specman`)',
    '',
    '1. Descubra o projeto e prepare requirements.md, design.md e tasks.md; apresente o plano para aprovação antes de implementar. Pergunte apenas o necessário. Revisões intermediárias são opcionais ou seguem as regras mais restritivas do projeto.',
    `2. O ritmo atual é \`${gateMode}\`: \`task\` pausa após cada tarefa; \`autopilot\` continua até precisar de autorização para publicar.`,
    `3. Respeite as permissões do hospedeiro e os limites de escrita do projeto. Planejamento e descoberta escrevem apenas em \`.specman/\` e \`${outputFolder}/\`; implementação depende de plano aprovado.`,
    `4. Estratégia Git: \`${gitStrategy}\`. Push e abertura de PR exigem autorização. O squad nunca aprova seu próprio PR nem faz merge em main ou develop. A decisão de merge cabe às pessoas responsáveis.`,
    '5. **PM único locutor e único despachante:** apenas `specman-product-manager` fala diretamente com o usuário e invoca subagentes, sempre com o ID oficial `specman-<role>`. Os demais papéis não delegam: retornam artefatos + `HANDOFF_PACKET` ao PM, que decide o próximo passo e monta o contexto de cada papel. Em harnesses com ferramenta nativa de subagente (`Task`, `invoke_subagent`, `@specman-<role>`), a invocação é exclusiva do PM.',
  ].join('\n');
}
