#!/usr/bin/env node
import { mkdtempSync, mkdirSync, existsSync, readFileSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join, resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const BIN = join(ROOT, 'bin', 'specman.js');

let failures = 0;
const check = (cond, msg) => {
  if (!cond) {
    console.error(`  ✗ ${msg}`);
    failures++;
  } else {
    console.log(`  ✓ ${msg}`);
  }
};

function runCli(cwd, args) {
  return execFileSync(process.execPath, [BIN, ...args], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

console.log('\n=== Testes E2E do CLI Spec-Man ===\n');

const tmpProject = mkdtempSync(join(tmpdir(), 'specman-e2e-'));

try {
  // 1. --version, --help, squad e demo
  const ver = runCli(tmpProject, ['--version']).trim();
  check(/^\d+\.\d+\.\d+$/.test(ver), `--version retornou versão válida (${ver})`);
  const help = runCli(tmpProject, ['--help']);
  check(help.includes('npx @wester.toliveira/spec-man <comando>') && help.includes('gate [modo]') && help.includes('squad') && help.includes('demo'), '--help exibiu comandos esperados');
  check(help.includes('SPEC-MAN') && help.includes('Orchestrator') && help.includes('Reviewer'), 'painel apresenta Spec-Man e os agentes');

  const squadOut = runCli(tmpProject, ['squad']);
  check(squadOut.includes('SPEC-MAN') && squadOut.includes('Orchestrator') && squadOut.includes('Designer'), 'comando squad exibiu galeria completa dos agentes');

  const demoOut = runCli(tmpProject, ['demo', '--fast']);
  check(demoOut.includes('FASE 1/6') && demoOut.includes('FASE 6/6') && demoOut.includes('PR #42'), 'comando demo --fast simulou todas as 6 fases até o PR');

  const squadLearnOut = runCli(tmpProject, ['squad', '--learn', '--no-anim']);
  check(squadLearnOut.includes('SPEC-LEARN') && squadLearnOut.includes('Mentor') && squadLearnOut.includes('Planner'), 'comando squad --learn exibiu galeria do modo Learn');

  // 2. install --yes com múltiplos harnesses
  const installOut = runCli(tmpProject, ['install', '--yes', '--engines=claude-code,antigravity,codex,opencode,gemini-cli']);
  check(installOut.includes('SPEC-MAN') && installOut.includes('/specman') && installOut.includes('Resumo da Instalação · Spec-Man'), 'instalação apresenta painel, marca Spec-Man e invocação');
  check(existsSync(join(tmpProject, '.specman', 'state.json')), 'state.json criado em .specman/');
  check(existsSync(join(tmpProject, '.specman', 'config.toml')), 'config.toml criado em .specman/');
  check(existsSync(join(tmpProject, '.specman', '_config', 'files-manifest.json')), 'files-manifest.json SHA-256 criado');
  check(existsSync(join(tmpProject, '.specman', 'assets', 'ghosts', 'specman.svg')), 'specman.svg instalado em .specman/assets/ghosts/');
  check(readFileSync(join(tmpProject, '.specman', 'assets', 'ghosts', 'orchestrator.svg'), 'utf8').includes('width="18" height="18"'), 'avatares SVG instalados no tamanho compacto 18×18');
  check(existsSync(join(tmpProject, 'CLAUDE.md')), 'CLAUDE.md criado');
  check(existsSync(join(tmpProject, 'AGENTS.md')), 'AGENTS.md criado');
  check(readFileSync(join(tmpProject, 'AGENTS.md'), 'utf8').includes('.agents/skills/specman/SKILL.md'), 'instrução compartilhada aponta para a skill Spec-Man');
  check(existsSync(join(tmpProject, 'GEMINI.md')), 'GEMINI.md criado');
  check(existsSync(join(tmpProject, '.claude', 'skills', 'specman', 'SKILL.md')), 'Orquestrador (/specman) instalado em .claude/skills/');
  check(existsSync(join(tmpProject, '.agents', 'skills', 'specman-architect', 'SKILL.md')), 'Architect (specman-architect) instalado em .agents/skills/');
  check(existsSync(join(tmpProject, '.agents', 'skills', 'specman-architect', 'agents', 'openai.yaml')), 'openai.yaml transportado para .agents/skills/');
  check(existsSync(join(tmpProject, '.agents', 'skills', 'specman-product-designer', 'SKILL.md')), 'Designer (specman-product-designer) instalado');
  check(existsSync(join(tmpProject, '.agents', 'skills', 'specman-backend-engineer', 'SKILL.md')), 'Dev Senior Backend (specman-backend-engineer) instalado');
  check(existsSync(join(tmpProject, '.agents', 'skills', 'specman-frontend-engineer', 'SKILL.md')), 'Dev Senior Frontend (specman-frontend-engineer) instalado');
  check(existsSync(join(tmpProject, '.agents', 'skills', 'specman-qa-engineer', 'SKILL.md')), 'QA & CI (specman-qa-engineer) instalado');
  check(existsSync(join(tmpProject, '.agents', 'skills', 'specman-security-reviewer', 'SKILL.md')), 'Reviewer & Security (specman-security-reviewer) instalado');
  check(existsSync(join(tmpProject, '.agents', 'skills', 'specman-planner', 'SKILL.md')), 'Planner (specman-planner) instalado');
  check(existsSync(join(tmpProject, '.agents', 'skills', 'specman-release-ops', 'SKILL.md')), 'Ops & Release (specman-release-ops) instalado');
  check(existsSync(join(tmpProject, '.specman', 'knowledge', 'architecture-patterns.md')), 'Base de Conhecimento (7 pilares) instalada em .specman/knowledge/');
  check(existsSync(join(tmpProject, '.agents', 'skills', 'specman-mentor', 'SKILL.md')), 'Mentor / SpecLearn (specman-mentor) instalado');
  check(existsSync(join(tmpProject, '.specman', 'features')), 'Estrutura .specman/features/ criada');

  const cfgInit = readFileSync(join(tmpProject, '.specman', 'config.toml'), 'utf8');
  check(/parallel_dispatch = false/.test(cfgInit) && /max_parallel_devs = 3/.test(cfgInit), 'config.toml contém gates de paralelismo e max_parallel_devs');

  // Verificar delegação real de subagentes nomeados pós-transporte
  const architectSkill = readFileSync(join(tmpProject, '.agents', 'skills', 'specman-architect', 'SKILL.md'), 'utf8');
  const architectYaml = readFileSync(join(tmpProject, '.agents', 'skills', 'specman-architect', 'agents', 'openai.yaml'), 'utf8');
  check(!/^disable-model-invocation:\s*true$/m.test(architectSkill), 'skill especialista habilitada para invocação como subagente nomeado');
  check(/allow_implicit_invocation:\s*true/m.test(architectYaml), 'openai.yaml habilitado para invocação implícita (lockstep)');
  check(existsSync(join(tmpProject, '.agents', 'agents', 'specman-architect.md')), 'subagente nativo .agents/agents/specman-architect.md gerado');
  check(existsSync(join(tmpProject, '.claude', 'agents', 'specman-architect.md')), 'subagente nativo .claude/agents/specman-architect.md gerado');
  check(existsSync(join(tmpProject, '.specman', '_config', 'subagents.json')), 'manifesto .specman/_config/subagents.json gerado');

  // 3. gate task (padrão) / autopilot (e aliases)
  runCli(tmpProject, ['gate', 'task']);
  let state = JSON.parse(readFileSync(join(tmpProject, '.specman', 'state.json'), 'utf8'));
  let cfg = readFileSync(join(tmpProject, '.specman', 'config.toml'), 'utf8');
  check(state.gate_mode === 'task' && /execution_level = "task"/.test(cfg), 'gate task atualizou state.json e config.toml');

  runCli(tmpProject, ['gate', 'autopilot']);
  state = JSON.parse(readFileSync(join(tmpProject, '.specman', 'state.json'), 'utf8'));
  check(state.gate_mode === 'autopilot', 'gate autopilot atualizado com sucesso');

  runCli(tmpProject, ['gate', 'piloto-automatico']);
  state = JSON.parse(readFileSync(join(tmpProject, '.specman', 'state.json'), 'utf8'));
  check(state.gate_mode === 'autopilot', 'alias "piloto-automatico" normalizado para "autopilot"');

  check(existsSync(join(tmpProject, '.specman', 'templates', 'requirements-template.md')), 'requirements-template.md instalado');
  check(existsSync(join(tmpProject, '.specman', 'templates', 'design-template.md')), 'design-template.md instalado');
  check(existsSync(join(tmpProject, '.specman', 'templates', 'tasks-template.md')), 'tasks-template.md instalado');

  // 4. status, validate e doctor
  const statusOut = runCli(tmpProject, ['status']);
  check(statusOut.includes('Gate ativo:') && statusOut.includes('autopilot'), 'status exibiu gate ativo atualizado');
  const archStatusOut = runCli(tmpProject, ['arquiteto', 'status']);
  check(archStatusOut.includes('spec-man: Status do Projeto'), 'spec-man <agente> status roteou para report do agente');
  const validateOut = runCli(tmpProject, ['validate']);
  check(validateOut.includes('Validação concluída'), 'validate executou com sucesso');
  const doctorOut = runCli(tmpProject, ['doctor']);
  check(doctorOut.includes('Instalação detectada') && doctorOut.includes('Arquivos íntegros'), 'doctor validou integridade do ambiente');

  // 5. mcp list e mcp add (incluindo Penpot, FigCraft e Pen.dev)
  const mcpListOut = runCli(tmpProject, ['mcp', 'list']);
  check(mcpListOut.includes('jira') && mcpListOut.includes('penpot') && mcpListOut.includes('figcraft') && mcpListOut.includes('stitch') && mcpListOut.includes('pencil'), 'mcp list exibiu catálogo completo com Penpot, FigCraft, Stitch e Pen.dev');

  runCli(tmpProject, ['mcp', 'add', 'jira,trello,figma,stitch,intellij,pendev,penpot,figcraft']);
  const claudeMcp = JSON.parse(readFileSync(join(tmpProject, '.mcp.json'), 'utf8'));
  const agyMcp = JSON.parse(readFileSync(join(tmpProject, '.agents', 'mcp_config.json'), 'utf8'));
  const opencodeMcp = JSON.parse(readFileSync(join(tmpProject, 'opencode.json'), 'utf8'));
  check(Boolean(claudeMcp.mcpServers?.jira && claudeMcp.mcpServers?.figma && claudeMcp.mcpServers?.stitch && claudeMcp.mcpServers?.pencil && claudeMcp.mcpServers?.penpot && claudeMcp.mcpServers?.figcraft && claudeMcp.mcpServers?.intellij), 'mcp add gravou .mcp.json (Claude Code) com penpot, figcraft, stitch e pendev→pencil');
  check(Boolean(agyMcp.mcpServers?.trello), 'mcp add gravou .agents/mcp_config.json (Antigravity)');
  check(Boolean(opencodeMcp.mcp?.jira), 'mcp add gravou opencode.json (OpenCode)');
  check(existsSync(join(tmpProject, '.specman', 'mcp.env.example')), 'mcp.env.example gerado sem tokens hardcoded');

  // 6. add-engine
  runCli(tmpProject, ['add-engine', 'cursor']);
  check(existsSync(join(tmpProject, '.cursorrules')), 'add-engine cursor criou .cursorrules');

  // 7. update preservando arquivo modificado pelo usuário e atualizando SVGs intactos
  const customSkillPath = join(tmpProject, '.agents', 'skills', 'specman-qa-engineer', 'SKILL.md');
  writeFileSync(customSkillPath, readFileSync(customSkillPath, 'utf8') + '\n<!-- custom-user-note -->\n', 'utf8');
  const ghostPath = join(tmpProject, '.specman', 'assets', 'ghosts', 'orchestrator.svg');
  rmSync(ghostPath, { force: true });
  runCli(tmpProject, ['update', '--yes']);
  const afterUpdate = readFileSync(customSkillPath, 'utf8');
  check(afterUpdate.includes('<!-- custom-user-note -->'), 'update preservou skill customizado pelo usuário via manifest SHA-256');
  check(existsSync(ghostPath) && readFileSync(ghostPath, 'utf8').includes('width="18" height="18"'), 'update restaurou/atualizou avatar SVG 18×18');
  check(existsSync(join(tmpProject, '.specman', 'state.json')) && existsSync(join(tmpProject, '.specman', 'config.toml')), 'update preservou estado e configuração');
  check(JSON.parse(readFileSync(join(tmpProject, '.specman', 'state.json'), 'utf8')).gate_mode === 'autopilot', 'update preservou ritmo configurado');

  // 8. uninstall preservando modificado e limpando .specman/
  runCli(tmpProject, ['uninstall', '--yes']);
  check(!existsSync(join(tmpProject, '.specman')), 'uninstall removeu .specman/');
  check(existsSync(customSkillPath), 'uninstall preservou arquivo customizado pelo usuário');
  check(!existsSync(join(tmpProject, 'GEMINI.md')), 'uninstall removeu entry file intacto (GEMINI.md)');
} finally {
  rmSync(tmpProject, { recursive: true, force: true });
}

// 9. Status detalhado (Arquiteto + árvore Épico→História→Task→Subtask + entregas + git diff + filtro por agente) & validate granularidade
const tmpDemand = mkdtempSync(join(tmpdir(), 'specman-demand-'));
try {
  execFileSync('git', ['init'], { cwd: tmpDemand, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'dev@example.com'], { cwd: tmpDemand, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'Dev'], { cwd: tmpDemand, stdio: 'ignore' });
  mkdirSync(join(tmpDemand, 'src', 'products'), { recursive: true });
  writeFileSync(join(tmpDemand, 'src', 'products', 'service.ts'), 'export const list = () => [];\n', 'utf8');
  execFileSync('git', ['add', '.'], { cwd: tmpDemand, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'init'], { cwd: tmpDemand, stdio: 'ignore' });

  runCli(tmpDemand, ['install', '--yes']);
  execFileSync('git', ['add', '.'], { cwd: tmpDemand, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'chore: install spec-man'], { cwd: tmpDemand, stdio: 'ignore' });
  writeFileSync(join(tmpDemand, 'src', 'products', 'service.ts'), 'export const list = () => [];\nexport const getById = (id: string) => id;\n', 'utf8');

  const statePath = join(tmpDemand, '.specman', 'state.json');
  const st = JSON.parse(readFileSync(statePath, 'utf8'));
  st.active_demand = 'D001-produtos';
  writeFileSync(statePath, JSON.stringify(st, null, 2), 'utf8');

  const specDir = join(tmpDemand, '.specman', 'features', 'D001-produtos');
  mkdirSync(specDir, { recursive: true });
  writeFileSync(
    join(specDir, 'requirements.md'),
    '# Requirements D001\n\n### REQ-01 — CRUD Produtos\n- [ ] **AC-01.1:** Operações CRUD funcionais.\n',
    'utf8'
  );
  writeFileSync(
    join(specDir, 'tasks.md'),
    '# Tasks D001\n\n- [x] **T01** CRUD de Produtos (`REQ-01`, `AC-01.1`)\n  - [x] `ST01.1` getAll\n  - [ ] `ST01.2` getById\n',
    'utf8'
  );
  writeFileSync(
    join(specDir, 'backlog.json'),
    JSON.stringify({
      demand_id: 'D001-produtos',
      title: 'CRUD Produtos',
      epics: [{
        id: 'E01',
        title: 'Catálogo',
        description: 'Gestão de produtos',
        acceptance_criteria: ['AC-01.1'],
        stories: [{
          id: 'H01',
          title: 'CRUD de Produtos',
          description: 'Operações básicas de produto',
          acceptance_criteria: ['AC-01.1'],
          tasks: [{
            id: 'T01',
            title: 'CRUD de Produtos',
            description: 'Serviço CRUD vertical de produtos',
            acceptance_criteria: ['AC-01.1'],
            specialty: 'backend',
            assigned_agents: ['Backend Dev'],
            spec_refs: ['REQ-01', 'AC-01.1'],
            files_scope: ['src/products/service.ts'],
            status: 'done',
            depends_on: [],
            subtasks: [
              { id: 'ST01.1', title: 'getAll', done: true },
              { id: 'ST01.2', title: 'getById', done: false },
            ],
          }],
        }],
      }],
    }, null, 2),
    'utf8'
  );

  const fullStatus = runCli(tmpDemand, ['status']);
  check(fullStatus.includes('Report do Architect'), 'status padrão exibiu Report do Architect');
  check(fullStatus.includes('Épico E01') && fullStatus.includes('História H01') && fullStatus.includes('ST01.1 getAll'), 'status exibiu árvore completa Épico → História → Task → Subtask');
  check(fullStatus.includes('O que foi entregue') && fullStatus.includes('src/products/service.ts'), 'status exibiu entregas e arquivos alterados com diff');

  const bobStatus = runCli(tmpDemand, ['status', 'backend-developer']);
  check(bobStatus.includes('Report de Backend Dev (API & DB)') && bobStatus.includes('ST01.1 getAll'), 'status backend-developer exibiu report específico do agente com subtasks');

  const valOut = runCli(tmpDemand, ['validate', '--diff']);
  check(valOut.includes('Validação concluída'), 'validate --diff aprovou demanda em .specman/features/');

  // 10. Saída --json (status, doctor, validate, gate) e gate approve
  const statusJson = JSON.parse(runCli(tmpDemand, ['status', '--json']));
  check(statusJson.ok === true && statusJson.active_demand?.id === 'D001-produtos', 'status --json retornou JSON válido da demanda');

  const doctorJson = JSON.parse(runCli(tmpDemand, ['doctor', '--json']));
  check(doctorJson.ok === true && doctorJson.telemetry === false && doctorJson.offline_capable === true, 'doctor --json confirmou integridade, schemas e modo offline');

  const valJson = JSON.parse(runCli(tmpDemand, ['validate', '--diff', '--json']));
  check(valJson.ok === true && valJson.demand === 'D001-produtos', 'validate --diff --json retornou resultado estruturado');

  let blockedDependencyGate = false;
  try {
    runCli(tmpDemand, ['gate', 'approve', 'dependency_approval', '--scope', 'redis', '--note', 'OK', '--json']);
  } catch (err) {
    blockedDependencyGate = err.status === 1 && String(err.stdout).includes('terminal interativo');
  }
  check(blockedDependencyGate, 'gate humano dependency_approval bloqueia aprovação fora de terminal interativo');

  const gateRejectJson = JSON.parse(
    runCli(tmpDemand, ['gate', 'reject', 'risk_approval', '--note', 'avaliacao de teste', '--json'])
  );
  check(
    gateRejectJson.ok === true &&
      gateRejectJson.entry.gate === 'risk_approval' &&
      gateRejectJson.entry.decision === 'rejected',
    'gate reject registra decisão auditável sem confirmação de aprovação'
  );

  let blockedDbGate = false;
  try {
    execFileSync(process.execPath, [BIN, 'gate', 'approve', 'db_migration', '--scope', 'db/migration/V1.sql', '--json'], {
      cwd: tmpDemand,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    blockedDbGate = err.status === 1 && String(err.stdout).includes('terminal interativo');
  }
  check(blockedDbGate, 'gate humano db_migration bloqueia aprovação fora de terminal interativo');

  const traceJson = JSON.parse(runCli(tmpDemand, ['trace', '--json']));
  check(traceJson.ok === true && traceJson.summary.ac_total === 1 && traceJson.summary.ac_covered === 1, 'trace --json gerou matriz REQ->AC->Task->Gate');

  const hookInstJson = JSON.parse(runCli(tmpDemand, ['hooks', 'install', '--json']));
  check(hookInstJson.ok === true && existsSync(join(tmpDemand, '.git', 'hooks', 'pre-push')), 'hooks install --json instalou pre-push');
  const hookUninstJson = JSON.parse(runCli(tmpDemand, ['hooks', 'uninstall', '--json']));
  check(hookUninstJson.ok === true && hookUninstJson.removed === true, 'hooks uninstall --json removeu pre-push limpo');
} finally {
  rmSync(tmpDemand, { recursive: true, force: true });
}

// 11. Instalação segura em repo corporativo: --dry-run, merge delimitado e --rollback
const tmpCorp = mkdtempSync(join(tmpdir(), 'specman-corp-'));
try {
  const corpRules = '# Regras da Empresa\n\nNunca commitar credenciais.\n';
  writeFileSync(join(tmpCorp, 'AGENTS.md'), corpRules, 'utf8');

  const dryJson = JSON.parse(runCli(tmpCorp, ['install', '--dry-run', '--offline', '--json', '--engines=antigravity']));
  check(dryJson.ok === true && dryJson.dry_run === true, 'install --dry-run --json retornou plano sem gravar');
  check(!existsSync(join(tmpCorp, '.specman')), 'install --dry-run não criou .specman/');
  check(readFileSync(join(tmpCorp, 'AGENTS.md'), 'utf8') === corpRules, 'install --dry-run preservou AGENTS.md intacto');

  const instJson = JSON.parse(runCli(tmpCorp, ['install', '--yes', '--offline', '--json', '--engines=antigravity']));
  check(instJson.ok === true && Boolean(instJson.backup_id), 'install --yes --json criou backup e concluiu');
  const merged = readFileSync(join(tmpCorp, 'AGENTS.md'), 'utf8');
  check(merged.includes('Regras da Empresa') && merged.includes('<!-- spec-man:start -->') && merged.includes('<!-- spec-man:end -->'), 'install preservou AGENTS.md existente com bloco delimitado');

  const rollbackJson = JSON.parse(runCli(tmpCorp, ['install', '--rollback', '--json']));
  check(rollbackJson.ok === true, 'install --rollback --json executou com sucesso');
  check(readFileSync(join(tmpCorp, 'AGENTS.md'), 'utf8') === corpRules, 'rollback restaurou AGENTS.md original da empresa');
  check(!existsSync(join(tmpCorp, '.specman')), 'rollback removeu .specman/ criado na instalação');
} finally {
  rmSync(tmpCorp, { recursive: true, force: true });
}

// 12. Base de Conhecimento (kb), mode control <-> learn, connect, modules, start, learn
const tmpKbE2eRoot = mkdtempSync(join(tmpdir(), 'specman-kb-e2e-'));
try {
  const saasDir = join(tmpKbE2eRoot, 'meu-app');
  mkdirSync(saasDir, { recursive: true });
  execFileSync('git', ['init', '-b', 'main'], { cwd: saasDir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@spec-man.dev'], { cwd: saasDir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'Test'], { cwd: saasDir, stdio: 'ignore' });
  runCli(saasDir, ['install', '--yes', '--engines=claude-code', '--no-anim', '--json']);

  const kbStatus = JSON.parse(runCli(saasDir, ['kb', 'status', '--json']));
  check(kbStatus.ok === true && kbStatus.pillars.length === 7, 'kb status --json listou os 7 pilares da Base de Conhecimento');

  const kbProp = JSON.parse(runCli(saasDir, ['kb', 'propose', '--category', 'security-policies', '--title', 'Exigir MFA em admin', '--decision', 'Rotas admin exigem MFA', '--json']));
  check(kbProp.ok === true && kbProp.id === 'KB-001', 'kb propose criou proposta KB-001 aguardando aprovação humana');

  let kbApproveBlocked = false;
  try {
    runCli(saasDir, ['kb', 'approve', 'KB-001', '--json']);
  } catch {
    kbApproveBlocked = true;
  }
  check(kbApproveBlocked === true, 'kb approve bloqueia autoaprovação fora de terminal interativo (TTY)');

  const connectJson = JSON.parse(runCli(saasDir, ['connect', 'jira', '--json']));
  check(connectJson.ok === true && connectJson.provider === 'jira', 'connect jira --json configurou Jira em 1 passo');

  const modulesJson = JSON.parse(runCli(saasDir, ['modules', '--json']));
  check(modulesJson.ok === true && Array.isArray(modulesJson.modules), 'modules --json executou com sucesso');

  const modeLearnJson = JSON.parse(runCli(saasDir, ['mode', 'learn', '--no-anim', '--json']));
  check(modeLearnJson.ok === true && modeLearnJson.mode === 'learn', 'mode learn alternou de control -> learn com sucesso');

  const modeAutoJson = JSON.parse(runCli(saasDir, ['mode', 'autopilot', '--no-anim', '--json']));
  check(modeAutoJson.ok === true && modeAutoJson.mode === 'control' && modeAutoJson.gate_mode === 'autopilot', 'alias autopilot virou control + gate autopilot');

  const modeBackJson = JSON.parse(runCli(saasDir, ['mode', 'control', '--no-anim', '--json']));
  check(modeBackJson.ok === true && modeBackJson.mode === 'control', 'mode control manteve control com sucesso');

  const introOff = JSON.parse(runCli(saasDir, ['intro', 'off', '--json']));
  check(introOff.ok === true && introOff.show_intro === false, 'intro off desativou exibição automática em config.user.toml');
  const introOn = JSON.parse(runCli(saasDir, ['intro', 'on', '--json']));
  check(introOn.ok === true && introOn.show_intro === true, 'intro on reativou exibição automática');

  const startBug = JSON.parse(runCli(saasDir, ['start', 'corrigir typo no botão salvar', '--yes', '--json']));
  check(
    startBug.ok === true &&
      startBug.mode === 'control' &&
      startBug.demand_type === 'bugfix' &&
      startBug.branch.startsWith('bugfix/'),
    'start classificou bugfix em modo control com branch GitFlow'
  );

  const startLearn = JSON.parse(runCli(saasDir, ['start', 'praticar endpoint rest', '--learn', '--stack', 'quarkus', '--yes', '--json']));
  check(
    startLearn.ok === true &&
      startLearn.learn_mode === true &&
      startLearn.learn_level === 'beginner' &&
      startLearn.active_agents.includes('specman-mentor'),
    'start --learn inicializou modo Learn com Mentor no nível beginner padrão'
  );

  const learnHint = JSON.parse(runCli(saasDir, ['learn', 'hint', '--level', '1', '--json']));
  check(learnHint.ok === true && learnHint.max_hint_level === 1, 'learn hint --level 1 registrou dica no progress.json');

  const learnLvl = JSON.parse(runCli(saasDir, ['learn', 'level', 'guided', '--json']));
  check(learnLvl.ok === true && learnLvl.level === 'guided' && learnLvl.decided_by === 'human', 'learn level guided alterou nível por decisão humana');

  // E2E com lesson beginner de exemplo a partir do backlog do Planner
  const learnStartControl = JSON.parse(
    runCli(saasDir, ['start', 'implementar validador de pedido', '--learn', '--stack', 'node-ts', '--level', 'beginner', '--yes', '--json'])
  );
  const learnSpecDir = join(saasDir, '.specman', 'features', learnStartControl.demand_id);
  mkdirSync(learnSpecDir, { recursive: true });
  writeFileSync(
    join(learnSpecDir, 'backlog.json'),
    JSON.stringify({
      demand_id: learnStartControl.demand_id,
      title: 'Validador de pedido',
      approved: true,
      epics: [{
        id: 'E01',
        title: 'Pedidos',
        description: 'Validar pedidos recebidos',
        acceptance_criteria: ['AC-01.1'],
        stories: [{
          id: 'H01',
          title: 'Validar total',
          description: 'Recusar total negativo',
          acceptance_criteria: ['AC-01.1'],
          tasks: [{
            id: 'T01',
            title: 'Criar função validateOrderTotal',
            description: 'Validar valor total positivo em src/order.js',
            acceptance_criteria: ['AC-01.1: retorna erro para total <= 0'],
            specialty: 'backend',
            depends_on: [],
            files_scope: ['src/order.js'],
            spec_refs: ['REQ-01', 'AC-01.1'],
            status: 'pending',
          }],
        }],
      }],
    }, null, 2),
    'utf8'
  );
  const learnGen = JSON.parse(runCli(saasDir, ['learn', 'generate', '--task', 'T01', '--level', 'beginner', '--json']));
  const begLessonPath = join(saasDir, '.specman', 'learn', 'T01', 'lesson.md');
  const begLessonText = existsSync(begLessonPath) ? readFileSync(begLessonPath, 'utf8') : '';
  check(
    learnGen.ok === true &&
      learnGen.generated_count === 1 &&
      begLessonText.includes('Decisões Técnicas e Motivos') &&
      begLessonText.includes('Código-fonte completo comentado') &&
      existsSync(join(saasDir, '.specman', 'learn', 'curriculum.md')),
    'learn generate gerou guia detalhado da task com decisões, motivos, código-fonte completo e curriculum.md'
  );
  const learnCp = JSON.parse(runCli(saasDir, ['learn', 'checkpoint', '--lesson', 'T01', '--cmd', 'node -e "process.exit(0)"', '--json']));
  check(learnCp.ok === true && learnCp.status === 'checkpoint_passed', 'learn checkpoint registrou evidência real na lesson beginner');
  writeFileSync(
    join(saasDir, '.specman', 'learn', 'T01', 'notes.md'),
    '# Notas — T01\n1. Conceito?\n- Validação de domínio na entrada.\n2. Invariante?\n- Total do pedido sempre positivo.\n3. Variação?\n- Validar limite máximo e moeda.\n',
    'utf8'
  );
  const learnDone = JSON.parse(runCli(saasDir, ['learn', 'complete', '--lesson', 'T01', '--json']));
  check(learnDone.ok === true && learnDone.status === 'completed', 'learn complete fechou lesson beginner após checkpoint e fixação');
  const learnErr = JSON.parse(
    runCli(saasDir, ['learn', 'error', 'Valor negativo aceito no pedido', '--cause', 'Faltou validação na entrada', '--rule', 'Validar domínio antes de salvar', '--lesson', 'T01', '--json'])
  );
  check(
    learnErr.ok === true &&
      existsSync(join(saasDir, '.specman', 'learn', 'error-notebook.md')) &&
      existsSync(join(saasDir, '.specman', 'learn', 'concept-map.md')) &&
      readFileSync(join(saasDir, '.specman', 'learn', 'error-notebook.md'), 'utf8').includes('ERR-01'),
    'learn error registrou erro em error-notebook.md e manteve concept-map.md'
  );
  const learnVal = JSON.parse(runCli(saasDir, ['validate', '--json']));
  check(learnVal.ok === true, 'validate aprovou lesson beginner completa de exemplo');

  // E2E: copiar/adaptar projeto de referência (--from) com start --learn para outra stack
  const fixtureSrc = join(ROOT, 'tests', 'fixtures', 'node-ts');
  const adaptRes = JSON.parse(
    runCli(saasDir, ['start', '--from', fixtureSrc, '--stack', 'quarkus', '--learn', '--yes', '--json'])
  );
  check(
    adaptRes.ok === true &&
      adaptRes.learn_mode === true &&
      adaptRes.learn_level === 'beginner' &&
      existsSync(join(saasDir, '.specman', 'references', 'source-analysis.md')) &&
      existsSync(join(saasDir, '.specman', 'learn', 'curriculum.md')),
    'start --from --learn --stack adaptou projeto de referência para outra stack com fluxo completo'
  );
} finally {
  rmSync(tmpKbE2eRoot, { recursive: true, force: true });
}

console.log('\n' + '='.repeat(60));
console.log(failures === 0 ? 'RESULTADO: ✓ TODOS OS TESTES E2E PASSARAM\n' : `RESULTADO: ✗ ${failures} falha(s)\n`);
process.exit(failures === 0 ? 0 : 1);
