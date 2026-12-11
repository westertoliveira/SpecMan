import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { normalizeGateMode } from '../installer/validator.js';
import { readJsonSafe, writeFileAtomic, writeJsonAtomic } from '../utils/json-safe.js';

function convertBacklogToTasksMd(backlog, demandId, gateMode) {
  const lines = [
    `# Tasks — ${demandId}: ${backlog.title || demandId}`,
    '',
    `> **Modo de Gate:** \`${gateMode}\` (\`task\` = pausa por tarefa | \`piloto-automatico\` = só para no PR final)`,
    '> **Legenda:** `[ ]` Pendente · `[-]` Em Progresso · `[x]` Concluído · `[!]` Bloqueado',
    '> *(Convertido automaticamente da v1 para o padrão Kiro v2)*',
    '',
  ];

  for (const epic of backlog.epics ?? []) {
    lines.push(`## ${epic.id} — ${epic.title || 'Épico'}`);
    for (const story of epic.stories ?? []) {
      lines.push(`### ${story.id} — ${story.title || 'História'}`);
      for (const task of story.tasks ?? []) {
        const done = task.status === 'done' || task.status === 'completed';
        const inProg = task.status === 'in_progress';
        const mark = done ? 'x' : inProg ? '-' : ' ';
        const reqs = Array.isArray(task.spec_refs) && task.spec_refs.length ? task.spec_refs.join(', ') : '-';
        const agents = Array.isArray(task.assigned_agents) && task.assigned_agents.length
          ? task.assigned_agents.join(', ')
          : (task.specialty || 'dev');
        const ext = task.external_id ? ` · \`Card: ${task.external_id}\`` : '';
        lines.push(`- [${mark}] **${task.id} — ${task.title || task.description || 'Tarefa'}** · \`${agents}\`${ext}`);
        lines.push(`  - **Requirements:** \`${reqs}\``);
        if (Array.isArray(task.files_scope) && task.files_scope.length) {
          lines.push(`  - **Escopo de arquivos:** \`${task.files_scope.join('`, `')}\``);
        }
        if (Array.isArray(task.subtasks) && task.subtasks.length) {
          lines.push('  - **Subtasks:**');
          for (const sub of task.subtasks) {
            const subDone = sub.status === 'done' || sub.status === 'completed' || sub.done === true;
            lines.push(`    - [${subDone ? 'x' : ' '}] \`${sub.id || 'ST'}\` ${sub.title || sub.description || ''}`);
          }
        }
      }
      lines.push('');
    }
  }
  return lines.join('\n');
}

function migrateDemandDir(projectRoot, outputFolder, demandId, gateMode) {
  const legacyDir = join(projectRoot, outputFolder, 'demands', demandId);
  const specDir = join(projectRoot, outputFolder, 'specs', demandId);
  if (!existsSync(legacyDir) || existsSync(specDir)) return false;

  mkdirSync(specDir, { recursive: true });
  cpSync(legacyDir, specDir, { recursive: true });

  const legacySpecPath = join(specDir, 'spec.md');
  const reqPath = join(specDir, 'requirements.md');
  const designPath = join(specDir, 'design.md');
  const tasksPath = join(specDir, 'tasks.md');
  const backlogPath = join(specDir, 'backlog.json');

  if (existsSync(legacySpecPath) && !existsSync(reqPath)) {
    const rawSpec = readFileSync(legacySpecPath, 'utf8');
    writeFileSync(
      reqPath,
      `<!-- Migrado de spec.md (v1) — revisar critérios no padrão EARS se necessário -->\n\n${rawSpec}`,
      'utf8'
    );
  }
  if (!existsSync(designPath)) {
    writeFileSync(
      designPath,
      `# Design — ${demandId}\n\n> *(Migrado da v1: consultar \`requirements.md\` e \`_sdd/context/project-soul.md\`.)*\n`,
      'utf8'
    );
  }
  if (existsSync(backlogPath) && !existsSync(tasksPath)) {
    const backlog = readJsonSafe(backlogPath);
    writeFileSync(tasksPath, convertBacklogToTasksMd(backlog, demandId, gateMode), 'utf8');
  }
  return true;
}

export function migrateV1ToV2(projectRoot, state) {
  const sddDir = join(projectRoot, '.sdd-flow');
  const outputFolder = state.output_folder || '_sdd';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = join(sddDir, 'backups', `v1-${stamp}`);

  mkdirSync(backupDir, { recursive: true });
  if (existsSync(join(sddDir, 'state.json'))) {
    cpSync(join(sddDir, 'state.json'), join(backupDir, 'state.json'));
  }
  if (existsSync(join(sddDir, 'config.toml'))) {
    cpSync(join(sddDir, 'config.toml'), join(backupDir, 'config.toml'));
  }

  const normalizedGate = normalizeGateMode(state.gate_mode) || 'task';
  state.gate_mode = normalizedGate;

  const configPath = join(sddDir, 'config.toml');
  if (existsSync(configPath)) {
    let rawConfig = readFileSync(configPath, 'utf8');
    rawConfig = rawConfig.replace(
      /^execution_level\s*=\s*"[^"]*"/m,
      `execution_level = "${normalizedGate}"`
    );
    writeFileAtomic(configPath, rawConfig);
  }

  const toMigrate = new Set([
    ...(state.active_demand ? [state.active_demand] : []),
    ...(Array.isArray(state.paused_demands) ? state.paused_demands : []),
  ]);

  let migratedDemands = 0;
  for (const id of toMigrate) {
    if (migrateDemandDir(projectRoot, outputFolder, id, normalizedGate)) {
      migratedDemands++;
    }
  }

  writeJsonAtomic(join(sddDir, 'state.json'), state);
  return { backupDir, migratedDemands, gateMode: normalizedGate };
}
