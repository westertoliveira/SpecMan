import type {
  AddendumAspectId,
  AddendumRisk,
  AddendumSuggestion,
  ApplicationArchetypeId,
  AspectDefinition,
  ArchetypeTriggerOverlay,
} from './types.js';

export const ASPECT_CATALOG: AspectDefinition[] = [
  {
    id: 'produto-escopo',
    label: 'Produto e escopo',
    description: 'Objetivo, fronteiras de entrega, métricas de sucesso e itens pós-gate.',
    defaultOwnerAgent: 'specman-product-manager',
    defaultRisk: 'medium',
    defaultReviewCost: 'low',
    defaultBlocking: false,
    keywords: ['escopo', 'mvp', 'objetivo', 'onboarding', 'plano', 'tier', 'jornada', 'produto', 'identidade', 'marca'],
    visualizations: ['mapa-escopo', 'fluxo-usuario', 'antes-depois'],
    exampleTitle: 'Escopo e fronteiras da entrega',
  },
  {
    id: 'ux-ui-fluxos',
    label: 'UX/UI, telas, estados e navegação',
    description: 'Fluxos de interação, estados vazios/erro/carregamento, navegação e fidelidade visual.',
    defaultOwnerAgent: 'specman-product-designer',
    defaultRisk: 'medium',
    defaultReviewCost: 'medium',
    defaultBlocking: false,
    keywords: ['tela', 'ui', 'ux', 'fluxo', 'menu', 'modal', 'dashboard', 'painel', 'responsivo', 'wireframe', 'design', 'visual', 'dialogo', 'navegacao', 'formulario'],
    visualizations: ['wireframe', 'fluxo-telas', 'mock-desktop-mobile', 'estados-ui'],
    exampleTitle: 'Fluxos de tela e estados de interface',
  },
  {
    id: 'dominio-regras',
    label: 'Domínio e regras de negócio',
    description: 'Invariantes, máquina de estados do domínio, cálculos, exceções e políticas.',
    defaultOwnerAgent: 'specman-business-analyst',
    defaultRisk: 'high',
    defaultReviewCost: 'medium',
    defaultBlocking: true,
    keywords: ['regra', 'negocio', 'calculo', 'desconto', 'comissao', 'billing', 'cobranca', 'assinatura', 'estoque', 'pedido', 'preco', 'status', 'aprovacao', 'workflow', 'fiscal', 'conciliacao'],
    visualizations: ['maquina-estados', 'tabela-decisao', 'regras-invariantes'],
    exampleTitle: 'Regras de negócio e estados do domínio',
  },
  {
    id: 'arquitetura-fronteiras',
    label: 'Arquitetura e fronteiras',
    description: 'Módulos, acoplamento, contratos internos, camadas e padrões adotados.',
    defaultOwnerAgent: 'specman-architect',
    defaultRisk: 'high',
    defaultReviewCost: 'medium',
    defaultBlocking: true,
    keywords: ['arquitetura', 'modulo', 'fronteira', 'microsservico', 'monolito', 'camada', 'hexagonal', 'ddd', 'acoplamento', 'tenancy', 'tenant', 'multi-tenant'],
    visualizations: ['diagrama-componentes', 'sequencia', 'antes-depois'],
    exampleTitle: 'Fronteiras de arquitetura e responsabilidades',
  },
  {
    id: 'dados-migrations',
    label: 'Dados, modelo, migrations e retenção',
    description: 'Entidades, relacionamentos, índices, migrations reversíveis, retenção e LGPD.',
    defaultOwnerAgent: 'specman-architect',
    defaultRisk: 'critical',
    defaultReviewCost: 'medium',
    defaultBlocking: true,
    keywords: ['banco', 'database', 'sql', 'postgres', 'mysql', 'mongo', 'schema', 'tabela', 'migration', 'migracao', 'indice', 'retencao', 'backup', 'dados', 'historico', 'etl', 'warehouse', 'save'],
    visualizations: ['erd', 'timeline-migration', 'exemplo-schema'],
    exampleTitle: 'Modelo de dados e estratégia de migration',
  },
  {
    id: 'apis-contratos',
    label: 'APIs, contratos, eventos e integrações',
    description: 'Endpoints, payloads, versionamento, webhooks, eventos assíncronos e contratos externos.',
    defaultOwnerAgent: 'specman-architect',
    defaultRisk: 'high',
    defaultReviewCost: 'medium',
    defaultBlocking: true,
    keywords: ['api', 'rest', 'graphql', 'grpc', 'endpoint', 'contrato', 'webhook', 'evento', 'integracao', 'payload', 'versionamento', 'sdk', 'cli', 'openapi', 'swagger', 'pagamento', 'gateway', 'frete'],
    visualizations: ['sequencia-api', 'payload-exemplo', 'tabela-endpoints'],
    exampleTitle: 'Contratos de API e integrações',
  },
  {
    id: 'seguranca-privacidade',
    label: 'Autenticação, autorização, segurança e privacidade',
    description: 'RBAC/ABAC, isolamento de tenant, segredos, threat model, criptografia e LGPD/compliance.',
    defaultOwnerAgent: 'specman-security-reviewer',
    defaultRisk: 'critical',
    defaultReviewCost: 'medium',
    defaultBlocking: true,
    keywords: ['auth', 'autenticacao', 'autorizacao', 'login', 'oauth', 'jwt', 'sso', 'permissao', 'rbac', 'role', 'seguranca', 'privacidade', 'lgpd', 'gdpr', 'criptografia', 'pii', 'token', 'rate limit', 'compliance', 'saude', 'financeiro', 'hipaa'],
    visualizations: ['matriz-permissoes', 'threat-model', 'fluxo-auth'],
    exampleTitle: 'Segurança, permissões e privacidade',
  },
  {
    id: 'erros-idempotencia',
    label: 'Erros, exceções, idempotência e concorrência',
    description: 'Códigos de erro, retries, backoff, idempotency key, locks e consistência eventual.',
    defaultOwnerAgent: 'specman-architect',
    defaultRisk: 'high',
    defaultReviewCost: 'medium',
    defaultBlocking: true,
    keywords: ['erro', 'excecao', 'idempotencia', 'idempotente', 'concorrencia', 'race', 'lock', 'transacao', 'retry', 'timeout', 'fallback', 'consistencia', 'duplicado', 'offline', 'sync', 'conflito'],
    visualizations: ['maquina-estados', 'payload-erro', 'sequencia-retry'],
    exampleTitle: 'Tratamento de erros, idempotência e concorrência',
  },
  {
    id: 'performance-escala',
    label: 'Performance, cache, filas e escalabilidade',
    description: 'SLO/latência, paginação, cache, filas, processamento em lote e custo computacional.',
    defaultOwnerAgent: 'specman-architect',
    defaultRisk: 'medium',
    defaultReviewCost: 'medium',
    defaultBlocking: false,
    keywords: ['performance', 'latencia', 'cache', 'redis', 'fila', 'queue', 'kafka', 'rabbitmq', 'job', 'batch', 'escala', 'escalabilidade', 'paginacao', 'streaming', 'bateria', 'fps', 'memoria', 'custo'],
    visualizations: ['fluxo-fila', 'metas-slo', 'antes-depois'],
    exampleTitle: 'Performance, cache e capacidade',
  },
  {
    id: 'observabilidade-auditoria',
    label: 'Observabilidade, logs, métricas, alertas e auditoria',
    description: 'Logs estruturados, tracing, métricas, alertas, trilha de auditoria e SLOs.',
    defaultOwnerAgent: 'specman-release-ops',
    defaultRisk: 'medium',
    defaultReviewCost: 'low',
    defaultBlocking: false,
    keywords: ['log', 'logs', 'metrica', 'observabilidade', 'alerta', 'tracing', 'opentelemetry', 'auditoria', 'audit', 'monitoramento', 'slo', 'sli', 'relatorio', 'bi'],
    visualizations: ['exemplo-log', 'tabela-metricas', 'fluxo-alerta'],
    exampleTitle: 'Observabilidade e trilha de auditoria',
  },
  {
    id: 'testes-aceite',
    label: 'Testes, critérios de aceite e dados de teste',
    description: 'Estratégia de testes, fixtures, cenários negativos, avaliação de modelo e critérios verificáveis.',
    defaultOwnerAgent: 'specman-qa-engineer',
    defaultRisk: 'medium',
    defaultReviewCost: 'low',
    defaultBlocking: false,
    keywords: ['teste', 'testes', 'aceite', 'e2e', 'contrato', 'fixture', 'mock', 'eval', 'avaliacao', 'qualidade', 'benchmark', 'rag', 'prompt', 'llm', 'modelo'],
    visualizations: ['matriz-testes', 'cenarios-bdd', 'exemplo-eval'],
    exampleTitle: 'Estratégia de testes e critérios de aceite',
  },
  {
    id: 'deploy-operacao',
    label: 'Deploy, rollback, feature flags e operação',
    description: 'Pipeline CI/CD, estratégia de rollout, feature flags, rollback seguro e runbook.',
    defaultOwnerAgent: 'specman-release-ops',
    defaultRisk: 'high',
    defaultReviewCost: 'low',
    defaultBlocking: false,
    keywords: ['deploy', 'rollback', 'feature flag', 'canary', 'blue-green', 'ci', 'cd', 'docker', 'kubernetes', 'k8s', 'terraform', 'infra', 'devops', 'loja', 'release', 'runbook'],
    visualizations: ['timeline-rollout', 'checklist-operacao', 'comando-exemplo'],
    exampleTitle: 'Deploy, feature flags e rollback',
  },
  {
    id: 'acessibilidade-i18n',
    label: 'Acessibilidade, internacionalização e responsividade',
    description: 'WCAG, navegação por teclado, leitor de tela, idiomas, fuso horário e moedas.',
    defaultOwnerAgent: 'specman-product-designer',
    defaultRisk: 'low',
    defaultReviewCost: 'low',
    defaultBlocking: false,
    keywords: ['acessibilidade', 'a11y', 'wcag', 'teclado', 'contraste', 'i18n', 'traducao', 'idioma', 'locale', 'fuso', 'timezone', 'moeda', 'rtl'],
    visualizations: ['checklist-a11y', 'tabela-locales', 'mock-desktop-mobile'],
    exampleTitle: 'Acessibilidade e internacionalização',
  },
  {
    id: 'migracao-compatibilidade',
    label: 'Migração, compatibilidade e depreciação',
    description: 'Coexistência com legado, strangler fig, dados históricos, breaking changes e plano de saída.',
    defaultOwnerAgent: 'specman-architect',
    defaultRisk: 'critical',
    defaultReviewCost: 'high',
    defaultBlocking: true,
    keywords: ['legado', 'modernizacao', 'strangler', 'depreciacao', 'deprecation', 'compatibilidade', 'breaking', 'upgrade', 'versao', 'coexistencia', 'migrar'],
    visualizations: ['timeline-migration', 'antes-depois', 'matriz-compatibilidade'],
    exampleTitle: 'Compatibilidade e plano de migração',
  },
  {
    id: 'riscos-tradeoffs',
    label: 'Riscos, trade-offs, alternativas rejeitadas e decisões pendentes',
    description: 'Trade-offs explícitos entre custo, prazo, segurança e complexidade técnica.',
    defaultOwnerAgent: 'specman-architect',
    defaultRisk: 'medium',
    defaultReviewCost: 'low',
    defaultBlocking: false,
    keywords: ['risco', 'tradeoff', 'trade-off', 'alternativa', 'decisao', 'pendencia', 'spike', 'poc', 'incerteza', 'dependencia'],
    visualizations: ['comparativo-opcoes', 'matriz-risco'],
    exampleTitle: 'Trade-offs e decisões em aberto',
  },
];

export const ARCHETYPE_CATALOG: ArchetypeTriggerOverlay[] = [
  {
    id: 'saas-web',
    label: 'Web / SaaS e painéis administrativos',
    description: 'Aplicações web multi-tenant com dashboards, onboarding, permissões e billing.',
    keywords: ['saas', 'web', 'dashboard', 'painel', 'admin', 'tenant', 'multi-tenant', 'billing', 'assinatura', 'onboarding', 'frontend'],
    focusAspects: ['ux-ui-fluxos', 'seguranca-privacidade', 'dominio-regras', 'acessibilidade-i18n'],
    triggers: [
      {
        aspect: 'seguranca-privacidade',
        title: 'Isolamento de tenancy e permissões (RBAC)',
        keywords: ['tenant', 'multi-tenant', 'permissao', 'rbac', 'role', 'admin'],
        risk: 'critical',
        blocking: true,
        reasonTemplate: 'SaaS com múltiplos tenants/perfis exige fronteira de acesso explícita para evitar vazamento entre contas.',
      },
      {
        aspect: 'dominio-regras',
        title: 'Regras de billing, planos e ciclo de assinatura',
        keywords: ['billing', 'assinatura', 'plano', 'cobranca', 'upgrade', 'trial'],
        risk: 'high',
        blocking: true,
        reasonTemplate: 'Regras de cobrança e planos impactam receita, acesso e tratamento de inadimplência.',
      },
    ],
  },
  {
    id: 'api-backend',
    label: 'Backend / API, microsserviços e integrações',
    description: 'Serviços REST/GraphQL/gRPC, filas, webhooks e integrações externas.',
    keywords: ['api', 'backend', 'microsservico', 'rest', 'graphql', 'grpc', 'webhook', 'endpoint', 'servico', 'integracao'],
    focusAspects: ['apis-contratos', 'erros-idempotencia', 'performance-escala', 'observabilidade-auditoria'],
    triggers: [
      {
        aspect: 'apis-contratos',
        title: 'Contratos de API, payloads e versionamento',
        keywords: ['api', 'endpoint', 'contrato', 'webhook', 'graphql', 'grpc', 'openapi'],
        risk: 'high',
        blocking: true,
        reasonTemplate: 'Mudança ou criação de contrato impacta consumidores e exige definição clara antes de implementar.',
      },
      {
        aspect: 'erros-idempotencia',
        title: 'Erros padronizados, idempotência e concorrência',
        keywords: ['idempotencia', 'idempotente', 'retry', 'webhook', 'concorrencia', 'lock'],
        risk: 'high',
        blocking: true,
        reasonTemplate: 'Chamadas externas e retries sem idempotência podem gerar duplicidade ou estado inconsistente.',
      },
    ],
  },
  {
    id: 'mobile',
    label: 'Mobile Android/iOS e multiplataforma',
    description: 'Apps móveis com offline/sync, permissões do aparelho, push e ciclo de vida.',
    keywords: ['mobile', 'android', 'ios', 'flutter', 'react native', 'kotlin', 'swift', 'app', 'push', 'offline', 'play store', 'app store'],
    focusAspects: ['erros-idempotencia', 'ux-ui-fluxos', 'seguranca-privacidade', 'performance-escala'],
    triggers: [
      {
        aspect: 'erros-idempotencia',
        title: 'Operação offline, fila local e sincronização',
        keywords: ['offline', 'sync', 'sincronizacao', 'conflito'],
        risk: 'high',
        blocking: true,
        reasonTemplate: 'Sincronização offline sem estratégia de conflito causa perda silenciosa de dados do usuário.',
      },
      {
        aspect: 'deploy-operacao',
        title: 'Publicação em loja, compatibilidade de versão e rollback',
        keywords: ['loja', 'play store', 'app store', 'release', 'push'],
        risk: 'medium',
        blocking: false,
        reasonTemplate: 'Apps distribuídos em loja convivem com versões antigas ativas e aprovação externa.',
      },
    ],
  },
  {
    id: 'desktop-cli-sdk',
    label: 'Desktop, CLI, bibliotecas/SDKs e ferramentas internas',
    description: 'Ferramentas locais, linhas de comando e pacotes reutilizáveis com foco em API pública.',
    keywords: ['cli', 'sdk', 'lib', 'biblioteca', 'pacote', 'desktop', 'electron', 'tauri', 'terminal', 'ferramenta interna'],
    focusAspects: ['apis-contratos', 'migracao-compatibilidade', 'testes-aceite', 'deploy-operacao'],
    triggers: [
      {
        aspect: 'apis-contratos',
        title: 'Interface pública (CLI/SDK), flags e códigos de saída',
        keywords: ['cli', 'sdk', 'flag', 'comando', 'exit code', 'semver'],
        risk: 'high',
        blocking: true,
        reasonTemplate: 'Interfaces públicas de CLI/SDK criam compromisso de compatibilidade com usuários e scripts.',
      },
    ],
  },
  {
    id: 'ecommerce-erp',
    label: 'E-commerce, ERP, financeiro, saúde e regulados',
    description: 'Domínios críticos com estoque, pedido, pagamento, fiscal, conciliação e compliance.',
    keywords: ['ecommerce', 'e-commerce', 'loja', 'carrinho', 'pedido', 'estoque', 'pagamento', 'pix', 'cartao', 'fiscal', 'nfe', 'erp', 'frete', 'conciliacao', 'financeiro', 'saude', 'educacao'],
    focusAspects: ['dominio-regras', 'erros-idempotencia', 'seguranca-privacidade', 'observabilidade-auditoria'],
    triggers: [
      {
        aspect: 'dominio-regras',
        title: 'Fluxo de pedido, estoque, pagamento e conciliação',
        keywords: ['pedido', 'estoque', 'pagamento', 'pix', 'cartao', 'fiscal', 'conciliacao', 'frete'],
        risk: 'critical',
        blocking: true,
        reasonTemplate: 'Erros em domínio financeiro, estoque ou fiscal geram impacto direto em receita e conformidade.',
      },
    ],
  },
  {
    id: 'dados-ia',
    label: 'Dados, BI, ETL, filas, IA/ML e agentes',
    description: 'Pipelines de dados, modelos, RAG, prompts, avaliação, custo, latência e governança.',
    keywords: ['dados', 'etl', 'bi', 'relatorio', 'pipeline', 'ia', 'ml', 'llm', 'rag', 'prompt', 'agente', 'embedding', 'modelo', 'eval', 'avaliacao'],
    focusAspects: ['dados-migrations', 'testes-aceite', 'performance-escala', 'seguranca-privacidade'],
    triggers: [
      {
        aspect: 'testes-aceite',
        title: 'Critérios de avaliação, qualidade e fallback de IA/Dados',
        keywords: ['rag', 'prompt', 'llm', 'modelo', 'eval', 'avaliacao', 'alucinacao', 'qualidade'],
        risk: 'high',
        blocking: true,
        reasonTemplate: 'Sistemas de IA/dados exigem métrica de avaliação e fallback explícito para evitar regressão silenciosa.',
      },
    ],
  },
  {
    id: 'infra-devops',
    label: 'Infraestrutura, DevOps, observabilidade e plataforma',
    description: 'Automação, pipelines CI/CD, IaC, Kubernetes, alertas e operação.',
    keywords: ['infra', 'devops', 'terraform', 'kubernetes', 'k8s', 'docker', 'ci/cd', 'pipeline', 'alerta', 'observabilidade', 'plataforma', 'sre'],
    focusAspects: ['deploy-operacao', 'observabilidade-auditoria', 'seguranca-privacidade', 'riscos-tradeoffs'],
    triggers: [
      {
        aspect: 'deploy-operacao',
        title: 'Rollout, rollback e impacto operacional',
        keywords: ['terraform', 'kubernetes', 'k8s', 'deploy', 'rollback', 'canary', 'blue-green'],
        risk: 'high',
        blocking: true,
        reasonTemplate: 'Mudanças de infraestrutura exigem plano claro de rollout e reversão antes da execução.',
      },
    ],
  },
  {
    id: 'legado-migracao',
    label: 'Legado, migração, modernização e refatoração',
    description: 'Transições graduais com compatibilidade retroativa, coexistência e rollback.',
    keywords: ['legado', 'migracao', 'migrar', 'modernizacao', 'refatoracao', 'strangler', 'depreciacao', 'upgrade', 'breaking change'],
    focusAspects: ['migracao-compatibilidade', 'dados-migrations', 'testes-aceite', 'deploy-operacao'],
    triggers: [
      {
        aspect: 'migracao-compatibilidade',
        title: 'Coexistência, compatibilidade e plano de rollback',
        keywords: ['legado', 'migracao', 'migrar', 'strangler', 'breaking', 'depreciacao', 'upgrade'],
        risk: 'critical',
        blocking: true,
        reasonTemplate: 'Migrações sem estratégia de coexistência e rollback ampliam o risco de indisponibilidade.',
      },
    ],
  },
  {
    id: 'jogo',
    label: 'Jogos e experiências interativas',
    description: 'Um arquétipo entre outros: gameplay, arte, animação, fases, controles, áudio e save.',
    keywords: ['jogo', 'game', 'gameplay', 'sprite', 'tilemap', 'fase', 'animacao', 'hud', 'audio', 'sfx', 'save', 'colisao'],
    focusAspects: ['ux-ui-fluxos', 'dominio-regras', 'performance-escala', 'dados-migrations'],
    triggers: [
      {
        aspect: 'ux-ui-fluxos',
        title: 'Menus, HUD, controles e fluxo de fase',
        keywords: ['hud', 'menu', 'fase', 'controle', 'dialogo', 'sprite', 'tilemap', 'animacao'],
        risk: 'medium',
        blocking: false,
        reasonTemplate: 'Detalhes de interação, HUD e animação evitam retrabalho visual após implementar a lógica.',
      },
    ],
  },
];

const RISK_ORDER: Record<AddendumRisk, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

function normalizeText(value: string): string {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function matchKeywords(normalizedText: string, keywords: string[]): string[] {
  const hits: string[] = [];
  for (const kw of keywords) {
    const nkw = normalizeText(kw);
    if (!nkw) continue;
    const escaped = nkw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (regex.test(normalizedText)) {
      hits.push(kw);
    }
  }
  return hits;
}

export function getAspectById(id: string): AspectDefinition | undefined {
  return ASPECT_CATALOG.find((a) => a.id === id);
}

export function getArchetypeById(id: string): ArchetypeTriggerOverlay | undefined {
  return ARCHETYPE_CATALOG.find((a) => a.id === id);
}

export function detectArchetypes(text: string): ApplicationArchetypeId[] {
  const normalized = normalizeText(text);
  const detected: ApplicationArchetypeId[] = [];
  for (const arch of ARCHETYPE_CATALOG) {
    const hits = matchKeywords(normalized, arch.keywords);
    if (hits.length > 0) {
      detected.push(arch.id);
    }
  }
  return detected;
}

export interface SuggestAddendaOptions {
  archetypes?: ApplicationArchetypeId[];
  existingAspects?: AddendumAspectId[];
  maxSuggestions?: number;
}

export function suggestAddenda(
  text: string,
  options: SuggestAddendaOptions = {}
): { archetypes: ApplicationArchetypeId[]; suggestions: AddendumSuggestion[] } {
  const normalized = normalizeText(text);
  const existing = new Set<AddendumAspectId>(options.existingAspects ?? []);
  const detectedArchetypes =
    options.archetypes && options.archetypes.length > 0
      ? options.archetypes
      : detectArchetypes(text);

  const byAspect = new Map<AddendumAspectId, AddendumSuggestion>();

  // 1) Gatilhos específicos dos arquétipos detectados (somente se houver match real de keyword)
  for (const archId of detectedArchetypes) {
    const arch = getArchetypeById(archId);
    if (!arch) continue;
    for (const trigger of arch.triggers) {
      if (existing.has(trigger.aspect)) continue;
      const hits = matchKeywords(normalized, trigger.keywords);
      if (hits.length === 0) continue;
      const aspectDef = getAspectById(trigger.aspect);
      if (!aspectDef) continue;
      const current = byAspect.get(trigger.aspect);
      if (!current || RISK_ORDER[trigger.risk] > RISK_ORDER[current.risk]) {
        byAspect.set(trigger.aspect, {
          aspect: trigger.aspect,
          aspect_label: aspectDef.label,
          title: trigger.title,
          owner_agent: aspectDef.defaultOwnerAgent,
          risk: trigger.risk,
          review_cost: aspectDef.defaultReviewCost,
          blocking: trigger.blocking,
          reason: `${trigger.reasonTemplate} (gatilhos: ${hits.join(', ')})`,
          matched_keywords: hits,
          archetype: arch.id,
          visualizations: aspectDef.visualizations,
        });
      }
    }
  }

  // 2) Gatilhos gerais do catálogo de 15 aspectos
  for (const aspect of ASPECT_CATALOG) {
    if (existing.has(aspect.id)) continue;
    const hits = matchKeywords(normalized, aspect.keywords);
    if (hits.length === 0) continue;
    const current = byAspect.get(aspect.id);
    if (current) {
      const merged = Array.from(new Set([...current.matched_keywords, ...hits]));
      current.matched_keywords = merged;
      continue;
    }
    byAspect.set(aspect.id, {
      aspect: aspect.id,
      aspect_label: aspect.label,
      title: aspect.exampleTitle,
      owner_agent: aspect.defaultOwnerAgent,
      risk: aspect.defaultRisk,
      review_cost: aspect.defaultReviewCost,
      blocking: aspect.defaultBlocking,
      reason: `Gatilhos identificados na demanda/código (${hits.join(', ')}): vale detalhar para reduzir ambiguidade e retrabalho.`,
      matched_keywords: hits,
      visualizations: aspect.visualizations,
    });
  }

  const ordered = Array.from(byAspect.values()).sort((a, b) => {
    if (a.blocking !== b.blocking) return a.blocking ? -1 : 1;
    if (RISK_ORDER[b.risk] !== RISK_ORDER[a.risk]) return RISK_ORDER[b.risk] - RISK_ORDER[a.risk];
    return b.matched_keywords.length - a.matched_keywords.length;
  });

  const maxSuggestions = options.maxSuggestions ?? ordered.length;
  return {
    archetypes: detectedArchetypes,
    suggestions: ordered.slice(0, maxSuggestions),
  };
}
