#!/usr/bin/env node
import { mkdtempSync, mkdirSync, existsSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'fs';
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

console.log('\n=== Testes E2E do CLI sdd-flow ===\n');

const tmpProject = mkdtempSync(join(tmpdir(), 'sdd-flow-e2e-'));

try {
  // 1. --version e --help
  const ver = runCli(tmpProject, ['--version']).trim();
  check(/^\d+\.\d+\.\d+$/.test(ver), `--version retornou versão válida (${ver})`);
  const help = runCli(tmpProject, ['--help']);
  check(help.includes('npx spec-man <comando>') && help.includes('gate [modo]'), '--help exibiu comandos esperados');
  check(help.includes('SPEC-MAN') && help.includes('Mark') && help.includes('Guido'), 'painel apresenta Spec-Man e os agentes');

  // 2. install --yes com múltiplos harnesses
  const installOut = runCli(tmpProject, ['install', '--yes', '--engines=claude-code,antigravity,codex,opencode,gemini-cli']);
  check(installOut.includes('SPEC-MAN') && installOut.includes('/specman'), 'instalação apresenta painel e nova invocação');
  check(existsSync(join(tmpProject, '.sdd-flow', 'state.json')), 'state.json criado');
  check(existsSync(join(tmpProject, '.sdd-flow', 'config.toml')), 'config.toml criado');
  check(existsSync(join(tmpProject, '.sdd-flow', '_config', 'files-manifest.json')), 'files-manifest.json SHA-256 criado');
  check(existsSync(join(tmpProject, 'CLAUDE.md')), 'CLAUDE.md criado');
  check(existsSync(join(tmpProject, 'AGENTS.md')), 'AGENTS.md criado');
  check(readFileSync(join(tmpProject, 'AGENTS.md'), 'utf8').includes('.agents/skills/specman/SKILL.md'), 'instrução compartilhada aponta para a skill Spec-Man');
  check(existsSync(join(tmpProject, 'GEMINI.md')), 'GEMINI.md criado');
  check(existsSync(join(tmpProject, '.claude', 'skills', 'specman', 'SKILL.md')), 'Orquestrador (/specman) instalado em .claude/skills/');
  check(existsSync(join(tmpProject, '.agents', 'skills', 'sdd-planner', 'SKILL.md')), 'Planner instalado em .agents/skills/');
  check(existsSync(join(tmpProject, '.agents', 'skills', 'sdd-planner', 'agents', 'openai.yaml')), 'openai.yaml transportado para .agents/skills/');
  check(existsSync(join(tmpProject, '.agents', 'skills', 'sdd-coordinator', 'SKILL.md')), 'Coordenador (Linus) instalado');
  check(existsSync(join(tmpProject, '.agents', 'skills', 'sdd-db-specialist', 'SKILL.md')), 'DB Specialist (Larry) instalado');
  check(existsSync(join(tmpProject, '.agents', 'skills', 'sdd-dev-senior-backend', 'SKILL.md')), 'Dev Senior Backend (Bob) instalado');
  check(existsSync(join(tmpProject, '.agents', 'skills', 'sdd-dev-senior-frontend', 'SKILL.md')), 'Dev Senior Frontend (Dan) instalado');
  check(existsSync(join(tmpProject, '_sdd', 'context')), 'Estrutura _sdd/ criada');

  const cfgInit = readFileSync(join(tmpProject, '.sdd-flow', 'config.toml'), 'utf8');
  check(/parallel_dispatch = false/.test(cfgInit) && /max_parallel_devs = 3/.test(cfgInit), 'config.toml contém gates de paralelismo e max_parallel_devs');

  // Verificar lockstep pós-transporte
  const plannerSkill = readFileSync(join(tmpProject, '.agents', 'skills', 'sdd-planner', 'SKILL.md'), 'utf8');
  const plannerYaml = readFileSync(join(tmpProject, '.agents', 'skills', 'sdd-planner', 'agents', 'openai.yaml'), 'utf8');
  check(/^disable-model-invocation:\s*true$/m.test(plannerSkill), 'flag disable-model-invocation preservada após instalação');
  check(/allow_implicit_invocation:\s*false/m.test(plannerYaml), 'flag allow_implicit_invocation preservada após instalação');

  // 3. gate task (padrão) / autopilot (e aliases)
  runCli(tmpProject, ['gate', 'task']);
  let state = JSON.parse(readFileSync(join(tmpProject, '.sdd-flow', 'state.json'), 'utf8'));
  let cfg = readFileSync(join(tmpProject, '.sdd-flow', 'config.toml'), 'utf8');
  check(state.gate_mode === 'task' && /execution_level = "task"/.test(cfg), 'gate task atualizou state.json e config.toml');

  runCli(tmpProject, ['gate', 'autopilot']);
  state = JSON.parse(readFileSync(join(tmpProject, '.sdd-flow', 'state.json'), 'utf8'));
  check(state.gate_mode === 'autopilot', 'gate autopilot atualizado com sucesso');

  runCli(tmpProject, ['gate', 'piloto-automatico']);
  state = JSON.parse(readFileSync(join(tmpProject, '.sdd-flow', 'state.json'), 'utf8'));
  check(state.gate_mode === 'autopilot', 'alias "piloto-automatico" normalizado para "autopilot"');

  runCli(tmpProject, ['gate', 'epic']);
  state = JSON.parse(readFileSync(join(tmpProject, '.sdd-flow', 'state.json'), 'utf8'));
  check(state.gate_mode === 'autopilot', 'alias legado "epic" normalizado para "autopilot"');

  check(existsSync(join(tmpProject, '.sdd-flow', 'templates', 'requirements-template.md')), 'requirements-template.md instalado');
  check(existsSync(join(tmpProject, '.sdd-flow', 'templates', 'design-template.md')), 'design-template.md instalado');
  check(existsSync(join(tmpProject, '.sdd-flow', 'templates', 'tasks-template.md')), 'tasks-template.md instalado');

  // 4. status, validate e doctor
  const statusOut = runCli(tmpProject, ['status']);
  check(statusOut.includes('Gate ativo:') && statusOut.includes('autopilot'), 'status exibiu gate ativo atualizado');
  const archStatusOut = runCli(tmpProject, ['arquiteto', 'status']);
  check(archStatusOut.includes('spec-man: Status do Projeto'), 'spec-man <agente> status roteou para report do agente');
  const validateOut = runCli(tmpProject, ['validate']);
  check(validateOut.includes('Validação concluída'), 'validate executou com sucesso');
  const doctorOut = runCli(tmpProject, ['doctor']);
  check(doctorOut.includes('Instalação detectada') && doctorOut.includes('Arquivos íntegros'), 'doctor validou integridade do ambiente');

  // 5. mcp list e mcp add
  const mcpListOut = runCli(tmpProject, ['mcp', 'list']);
  check(mcpListOut.includes('jira') && mcpListOut.includes('trello') && mcpListOut.includes('figma') && mcpListOut.includes('stitch') && mcpListOut.includes('intellij') && mcpListOut.includes('pencil'), 'mcp list exibiu catálogo completo');

  runCli(tmpProject, ['mcp', 'add', 'jira,trello,figma,stitch,intellij,pendev']);
  const claudeMcp = JSON.parse(readFileSync(join(tmpProject, '.mcp.json'), 'utf8'));
  const agyMcp = JSON.parse(readFileSync(join(tmpProject, '.agents', 'mcp_config.json'), 'utf8'));
  const opencodeMcp = JSON.parse(readFileSync(join(tmpProject, 'opencode.json'), 'utf8'));
  check(Boolean(claudeMcp.mcpServers?.jira && claudeMcp.mcpServers?.figma && claudeMcp.mcpServers?.stitch && claudeMcp.mcpServers?.pencil && claudeMcp.mcpServers?.intellij), 'mcp add gravou .mcp.json (Claude Code) com stitch e alias pendev→pencil');
  check(Boolean(agyMcp.mcpServers?.trello), 'mcp add gravou .agents/mcp_config.json (Antigravity)');
  check(Boolean(opencodeMcp.mcp?.jira), 'mcp add gravou opencode.json (OpenCode)');
  check(existsSync(join(tmpProject, '.sdd-flow', 'mcp.env.example')), 'mcp.env.example gerado sem tokens hardcoded');

  // 6. add-engine
  runCli(tmpProject, ['add-engine', 'cursor']);
  check(existsSync(join(tmpProject, '.cursorrules')), 'add-engine cursor criou .cursorrules');

  // 7. update preservando arquivo modificado pelo usuário
  const customSkillPath = join(tmpProject, '.agents', 'skills', 'sdd-qa', 'SKILL.md');
  writeFileSync(customSkillPath, readFileSync(customSkillPath, 'utf8') + '\n<!-- custom-user-note -->\n', 'utf8');
  runCli(tmpProject, ['update', '--yes']);
  const afterUpdate = readFileSync(customSkillPath, 'utf8');
  check(afterUpdate.includes('<!-- custom-user-note -->'), 'update preservou skill customizado pelo usuário via manifest SHA-256');
  check(existsSync(join(tmpProject, '.sdd-flow', 'state.json')) && existsSync(join(tmpProject, '.sdd-flow', 'config.toml')) && existsSync(join(tmpProject, '.sdd-flow', 'assets', 'ghosts', 'mark.svg')), 'update preservou estado, configuração e avatares');
  check(JSON.parse(readFileSync(join(tmpProject, '.sdd-flow', 'state.json'), 'utf8')).gate_mode === 'autopilot', 'update preservou ritmo configurado');

  // 8. uninstall preservando modificado e limpando .sdd-flow/
  runCli(tmpProject, ['uninstall', '--yes']);
  check(!existsSync(join(tmpProject, '.sdd-flow')), 'uninstall removeu .sdd-flow/');
  check(existsSync(customSkillPath), 'uninstall preservou arquivo customizado pelo usuário');
  check(!existsSync(join(tmpProject, 'GEMINI.md')), 'uninstall removeu entry file intacto (GEMINI.md)');
} finally {
  rmSync(tmpProject, { recursive: true, force: true });
}

// 9. Migração v1 -> v2 + validação cruzada requirements.md <-> tasks.md
const tmpV1 = mkdtempSync(join(tmpdir(), 'spec-man-v1-'));
try {
  runCli(tmpV1, ['install', '--yes']);
  const statePath = join(tmpV1, '.sdd-flow', 'state.json');
  const v1State = JSON.parse(readFileSync(statePath, 'utf8'));
  v1State.version = '1.0.4';
  v1State.gate_mode = 'history';
  v1State.active_demand = 'D001-login';
  writeFileSync(statePath, JSON.stringify(v1State, null, 2), 'utf8');

  const cfgPath = join(tmpV1, '.sdd-flow', 'config.toml');
  writeFileSync(cfgPath, readFileSync(cfgPath, 'utf8').replace(/execution_level = "[^"]*"/, 'execution_level = "history"'), 'utf8');

  const demandDir = join(tmpV1, '_sdd', 'demands', 'D001-login');
  mkdirSync(demandDir, { recursive: true });
  writeFileSync(
    join(demandDir, 'spec.md'),
    '# Spec D001\n\n### REQ-01 — Login\n- [ ] **AC-01.1:** Quando enviar credenciais válidas, retornar token.\n',
    'utf8'
  );
  writeFileSync(
    join(demandDir, 'backlog.json'),
    JSON.stringify({
      demand_id: 'D001-login',
      title: 'Login',
      epics: [{
        id: 'E01',
        title: 'Auth',
        description: 'Autenticação',
        acceptance_criteria: ['AC-01.1'],
        stories: [{
          id: 'H01',
          title: 'Login API',
          description: 'Endpoint de login',
          acceptance_criteria: ['AC-01.1'],
          tasks: [{
            id: 'T01',
            title: 'Implementar login',
            description: 'Endpoint POST /login',
            acceptance_criteria: ['AC-01.1'],
            spec_refs: ['REQ-01', 'AC-01.1'],
            files_scope: ['src/auth/'],
            subtasks: [{ id: 'ST01.1', title: 'Criar rota e service', status: 'pending' }],
            status: 'pending',
            depends_on: [],
          }],
        }],
      }],
    }, null, 2),
    'utf8'
  );

  const legacySkillDir = join(tmpV1, '.agents', 'skills', 'sdd-flow');
  mkdirSync(legacySkillDir, { recursive: true });
  writeFileSync(join(legacySkillDir, 'SKILL.md'), '# legacy\n', 'utf8');
  writeFileSync(join(tmpV1, '.sdd-flow', 'templates', 'spec-template.md'), '# legacy\n', 'utf8');

  runCli(tmpV1, ['update', '--yes']);
  const migratedState = JSON.parse(readFileSync(statePath, 'utf8'));
  const specDir = join(tmpV1, '_sdd', 'specs', 'D001-login');
  const backups = readdirSync(join(tmpV1, '.sdd-flow', 'backups'));
  check(!existsSync(legacySkillDir), 'update removeu pasta de skill legada (.agents/skills/sdd-flow)');
  check(!existsSync(join(tmpV1, '.sdd-flow', 'templates', 'spec-template.md')), 'update removeu template legado (spec-template.md)');
  check(migratedState.gate_mode === 'autopilot', 'migração v1→v2 normalizou gate_mode "history" para "autopilot"');
  check(backups.some((b) => b.startsWith('v1-')), 'migração v1→v2 criou backup em .sdd-flow/backups/');
  check(existsSync(join(specDir, 'requirements.md')) && existsSync(join(specDir, 'design.md')), 'migração v1→v2 gerou requirements.md e design.md');
  check(readFileSync(join(specDir, 'tasks.md'), 'utf8').includes('ST01.1'), 'migração v1→v2 gerou tasks.md preservando subtasks');

  const valMigrated = runCli(tmpV1, ['validate', '--diff']);
  check(valMigrated.includes('Validação concluída'), 'validate --diff aprovou demanda migrada com cobertura REQ/AC');
} finally {
  rmSync(tmpV1, { recursive: true, force: true });
}

console.log('\n' + '='.repeat(60));
console.log(failures === 0 ? 'RESULTADO: ✓ TODOS OS TESTES E2E PASSARAM\n' : `RESULTADO: ✗ ${failures} falha(s)\n`);
process.exit(failures === 0 ? 0 : 1);
