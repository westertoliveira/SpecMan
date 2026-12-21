export interface McpCatalogEntry {
  id: string;
  name: string;
  category: string;
  agents: string[];
  description: string;
  transport: string;
  command: string;
  args: string[];
  env: Record<string, string>;
  notes: string;
}

export interface HarnessMcpTarget {
  path: string;
  format: 'mcpServers' | 'opencode' | 'vscodeServers';
}

export const MCP_CATALOG: McpCatalogEntry[] = [
  {
    id: 'jira',
    name: 'Jira / Atlassian',
    category: 'Gestão de Projeto (Orchestrator)',
    agents: ['specman'],
    description: 'Cria e atualiza Épicos, Histórias, Tarefas e Subtarefas no Jira/Confluence.',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', 'mcp-remote', 'https://mcp.atlassian.com/v1/sse'],
    env: {},
    notes: 'Usa autenticação OAuth no navegador na primeira conexão (sem token hardcoded).',
  },
  {
    id: 'trello',
    name: 'Trello',
    category: 'Gestão de Projeto (Orchestrator)',
    agents: ['specman'],
    description: 'Gerencia quadros, listas, cartões e checklists no Trello.',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@delorenj/mcp-server-trello'],
    env: {
      TRELLO_API_KEY: '${TRELLO_API_KEY}',
      TRELLO_TOKEN: '${TRELLO_TOKEN}',
    },
    notes: 'Gere sua API Key e Token em https://trello.com/power-ups/admin.',
  },
  {
    id: 'github',
    name: 'GitHub',
    category: 'Gestão de Projeto & PRs (Orchestrator / Reviewer / QA)',
    agents: ['specman', 'specman-security-reviewer', 'specman-qa-engineer'],
    description: 'Issues, Projects, Pull Requests, reviews e status de CI no GitHub.',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-github'],
    env: {
      GITHUB_PERSONAL_ACCESS_TOKEN: '${GITHUB_PERSONAL_ACCESS_TOKEN}',
    },
    notes: 'Alternativa: ter o CLI oficial "gh" autenticado (gh auth login).',
  },
  {
    id: 'linear',
    name: 'Linear',
    category: 'Gestão de Projeto (Orchestrator)',
    agents: ['specman'],
    description: 'Sincroniza ciclos, projetos e issues no Linear.',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', 'mcp-remote', 'https://mcp.linear.app/sse'],
    env: {},
    notes: 'Autenticação OAuth na primeira conexão.',
  },
  {
    id: 'stitch',
    name: 'Google Stitch',
    category: 'Design & Frontend (UX / UI)',
    agents: ['specman-product-designer', 'specman-frontend-engineer'],
    description: 'Gera, edita e sincroniza telas, variantes e Design DNA com o Google Stitch.',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@_davideast/stitch-mcp', 'proxy'],
    env: {
      STITCH_API_KEY: '${STITCH_API_KEY}',
    },
    notes: 'Autentique via Google Cloud / Stitch API Key antes de usar.',
  },
  {
    id: 'figma',
    name: 'Figma',
    category: 'Design & Frontend (UX / UI)',
    agents: ['specman-product-designer', 'specman-frontend-engineer'],
    description: 'Lê frames, tokens, componentes e variáveis diretamente do Figma.',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', 'figma-developer-mcp', '--stdio'],
    env: {
      FIGMA_API_KEY: '${FIGMA_API_KEY}',
    },
    notes: 'Crie um Personal Access Token em Figma → Settings → Security.',
  },
  {
    id: 'pencil',
    name: 'Pen.dev / OpenPencil (pendev)',
    category: 'Design & Frontend (UX / UI)',
    agents: ['specman-product-designer', 'specman-frontend-engineer'],
    description: 'Canvas visual code-first (.pen) via MCP oficial/open-source @open-pencil/mcp.',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@open-pencil/mcp'],
    env: {},
    notes: 'Requer o app Pen.dev / OpenPencil aberto localmente (ou endpoint HTTP cloud.openpencil.dev/mcp).',
  },
  {
    id: 'penpot',
    name: 'Penpot (Open-Source Design)',
    category: 'Design & Frontend (UX / UI)',
    agents: ['specman-product-designer', 'specman-frontend-engineer'],
    description: 'Servidor MCP oficial do Penpot (@penpot/mcp) — open-source e self-hostable para equipes e empresas.',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@penpot/mcp'],
    env: {},
    notes: 'Instale o plugin MCP no Penpot (ou instância self-hosted) e conecte o workspace antes de usar.',
  },
  {
    id: 'figcraft',
    name: 'FigCraft (ArtCraft Local-First)',
    category: 'Design & Frontend (UX / UI)',
    agents: ['specman-product-designer', 'specman-frontend-engineer'],
    description: 'Editor de UI open-source local-first em Rust (ArtCraft) com servidor MCP embutido via figcraft-cli.',
    transport: 'stdio',
    command: 'figcraft-cli',
    args: ['mcp'],
    env: {},
    notes: 'Requer o binário figcraft-cli instalado no PATH (https://github.com/divikwu/figcraft).',
  },
  {
    id: 'intellij',
    name: 'IntelliJ IDEA / JetBrains',
    category: 'IDE & Código (Architect / Dev Senior)',
    agents: ['specman-architect', 'specman-backend-engineer', 'specman-frontend-engineer', 'specman-security-reviewer'],
    description: 'Conecta ao índice semântico, refatorações, terminal e runner da IDE JetBrains.',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@jetbrains/mcp-proxy'],
    env: {},
    notes: 'Instale o plugin "MCP Server" no IntelliJ IDEA / WebStorm / PyCharm e mantenha a IDE aberta.',
  },
  {
    id: 'context7',
    name: 'Context7 (Documentação Atualizada)',
    category: 'IDE & Código (Architect / Dev Senior)',
    agents: ['specman-architect', 'specman-backend-engineer', 'specman-frontend-engineer'],
    description: 'Consulta documentação oficial atualizada de qualquer biblioteca/framework.',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@upstash/context7-mcp'],
    env: {},
    notes: 'Funciona sem chave de API para uso padrão.',
  },
  {
    id: 'playwright',
    name: 'Playwright (Testes E2E e Navegador)',
    category: 'QA & Testes (QA & CI)',
    agents: ['specman-qa-engineer', 'specman-product-designer'],
    description: 'Automação de navegador para testar fluxos frontend, casos de borda e responsividade.',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@playwright/mcp@latest'],
    env: {},
    notes: 'Excelente para o QA Independente validar fluxos reais no navegador.',
  },
  {
    id: 'chrome-devtools',
    name: 'Chrome DevTools',
    category: 'QA & Testes (QA / Frontend)',
    agents: ['specman-qa-engineer', 'specman-frontend-engineer'],
    description: 'Inspeciona DOM, console, rede e performance em tempo real no Chrome.',
    transport: 'stdio',
    command: 'npx',
    args: ['-y', 'chrome-devtools-mcp@latest'],
    env: {},
    notes: 'Útil para diagnosticar erros de rede, layout e console em aplicações web.',
  },
];

export const HARNESS_MCP_TARGETS: Record<string, HarnessMcpTarget> = {
  'claude-code':    { path: '.mcp.json',                 format: 'mcpServers' },
  'antigravity':    { path: '.agents/mcp_config.json',   format: 'mcpServers' },
  'cursor':         { path: '.cursor/mcp.json',          format: 'mcpServers' },
  'gemini-cli':     { path: '.gemini/settings.json',     format: 'mcpServers' },
  'opencode':       { path: 'opencode.json',             format: 'opencode' },
  'github-copilot': { path: '.vscode/mcp.json',          format: 'vscodeServers' },
};

export function findMcpById(id: string): McpCatalogEntry | null {
  const clean = String(id).trim().toLowerCase();
  if (clean === 'pendev' || clean === 'pencil.dev' || clean === 'pen.dev' || clean === 'openpencil' || clean === 'open-pencil') {
    return MCP_CATALOG.find((m) => m.id === 'pencil') ?? null;
  }
  if (clean === 'artcraft') {
    return MCP_CATALOG.find((m) => m.id === 'figcraft') ?? null;
  }
  if (clean === 'jetbrains') {
    return MCP_CATALOG.find((m) => m.id === 'intellij') ?? null;
  }
  return MCP_CATALOG.find((m) => m.id === clean) ?? null;
}
