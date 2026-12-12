import { existsSync, readFileSync, readdirSync } from 'fs';
import { join, resolve } from 'path';
import { execFileSync } from 'child_process';
import { checkExistingInstallation } from '../installer/validator.js';
import { readJsonSafe } from '../utils/json-safe.js';

function detectCycle(tasks) {
  const map = new Map(tasks.map((t) => [t.id, t.depends_on ?? []]));
  const state = new Map();
  function dfs(id) {
    if (state.get(id) === 1) return true;
    if (state.get(id) === 2) return false;
    state.set(id, 1);
    for (const dep of map.get(id) ?? []) {
      if (map.has(dep) && dfs(dep)) return true;
    }
    state.set(id, 2);
    return false;
  }
  for (const id of map.keys()) {
    if (dfs(id)) return id;
  }
  return null;
}

function extractSpecIds(text) {
  const reqs = new Set(text.match(/\bREQ-\d+\b/g) ?? []);
  const acs = new Set(text.match(/\bAC-\d+\.\d+\b/g) ?? []);
  return { reqs, acs };
}

export default async function validate(args = []) {
  const { default: chalk } = await import('chalk');
  const checkDiff = args.includes('--diff');
  const phaseIdx = args.findIndex((a) => a === '--phase' || a === '-p');
  const phase = phaseIdx >= 0 ? String(args[phaseIdx + 1] ?? '').trim().toLowerCase() : null;
  const projectRoot = resolve(process.cwd());
  const existing = checkExistingInstallation(projectRoot);

  console.log(chalk.bold('\n  spec-man: Validação Determinística\n'));

  if (!existing.installed) {
    console.log(chalk.yellow('  O spec-man não está instalado neste projeto.\n'));
    process.exitCode = 1;
    return;
  }

  const outputFolder = existing.state.output_folder || '_sdd';
  const errors = [];
  const warnings = [];

  const soulPath = join(projectRoot, outputFolder, 'context', 'project-soul.md');
  if (existsSync(soulPath)) {
    const lines = readFileSync(soulPath, 'utf8').split('\n').length;
    if (lines > 60) warnings.push(`project-soul.md tem ${lines} linhas (teto recomendado: 60)`);
  }

  for (const stFile of ['product.md', 'tech.md', 'structure.md']) {
    const p = join(projectRoot, outputFolder, 'steering', stFile);
    if (existsSync(p)) {
      const lines = readFileSync(p, 'utf8').split('\n').length;
      if (lines > 45) warnings.push(`steering/${stFile} tem ${lines} linhas (teto recomendado: 45)`);
    }
  }
  const modulesDir = join(projectRoot, outputFolder, 'steering', 'modules');
  if (existsSync(modulesDir)) {
    for (const f of readdirSync(modulesDir)) {
      if (!f.endsWith('.md')) continue;
      const lines = readFileSync(join(modulesDir, f), 'utf8').split('\n').length;
      if (lines > 50) warnings.push(`steering/modules/${f} tem ${lines} linhas (teto recomendado: 50)`);
    }
  }

  const demandId = existing.state.active_demand;
  if (demandId) {
    const demandDir = join(projectRoot, outputFolder, 'specs', demandId);
    const handoffPath = join(demandDir, 'handoff.md');
    if (existsSync(handoffPath)) {
      const lines = readFileSync(handoffPath, 'utf8').split('\n').length;
      if (lines > 45) warnings.push(`handoff.md tem ${lines} linhas (teto recomendado: 45)`);
    }

    const reqPath = join(demandDir, 'requirements.md');
    const designPath = join(demandDir, 'design.md');
    const tasksMdPath = join(demandDir, 'tasks.md');

    if (phase === 'requirements') {
      if (!existsSync(reqPath)) {
        errors.push('requirements.md ausente para a Fase 1');
      } else {
        const reqText = readFileSync(reqPath, 'utf8');
        if (!/-\s+\[[ xX]\]/.test(reqText)) errors.push('requirements.md sem caixinhas (- [ ] / - [x]) no padrão Kiro');
        if (!/\b(RF|REQ)-\d+\b/.test(reqText)) errors.push('requirements.md sem identificadores RF-xx ou REQ-xx');
        if (!/\bAC-\d+\.\d+\b/.test(reqText)) errors.push('requirements.md sem critérios de aceite AC-xx.y');
        if (!/\bRN-\d+\b/.test(reqText)) warnings.push('requirements.md sem Regras de Negócio (RN-xx) explícitas');
      }
    }

    if (phase === 'design') {
      if (!existsSync(designPath)) {
        errors.push('design.md ausente para a Fase 2');
      } else {
        const designText = readFileSync(designPath, 'utf8');
        if (!/```mermaid/i.test(designText)) errors.push('design.md sem diagrama Mermaid obrigatório');
        if (!/estrutura de pastas|folder structure/i.test(designText)) errors.push('design.md sem seção de Estrutura de Pastas');
        if (!/\b(RF|REQ)-\d+\b/.test(designText)) warnings.push('design.md sem vínculo explícito com REQ-xx/RF-xx');
      }
    }

    if (phase === 'tasks') {
      if (!existsSync(tasksMdPath)) {
        errors.push('tasks.md ausente para a Fase 3');
      } else {
        const tasksText = readFileSync(tasksMdPath, 'utf8');
        if (!/-\s+\[[ xX\-!]\]/.test(tasksText)) errors.push('tasks.md sem caixinhas (- [ ] / - [x]) no padrão Kiro');
        for (const label of ['Objetivo', 'Implementação', 'Testes', 'Demo']) {
          if (!new RegExp(`\\*\\*${label}`, 'i').test(tasksText)) {
            errors.push(`tasks.md sem bloco obrigatório **${label}** nas tasks`);
          }
        }
      }
    }

    const backlogPath = join(demandDir, 'backlog.json');
    if (existsSync(backlogPath)) {
      const data = readJsonSafe(backlogPath);
      const allTasks = [];
      for (const epic of data.epics ?? []) {
        if (!epic.description) warnings.push(`Épico ${epic.id} sem description`);
        if (!Array.isArray(epic.acceptance_criteria) || epic.acceptance_criteria.length === 0) {
          warnings.push(`Épico ${epic.id} sem acceptance_criteria`);
        }
        for (const story of epic.stories ?? []) {
          if (!story.description) warnings.push(`História ${story.id} sem description`);
          if (!Array.isArray(story.acceptance_criteria) || story.acceptance_criteria.length === 0) {
            warnings.push(`História ${story.id} sem acceptance_criteria`);
          }
          for (const task of story.tasks ?? []) {
            allTasks.push(task);
            if (!task.description) errors.push(`Tarefa ${task.id} sem description`);
            if (!Array.isArray(task.acceptance_criteria) || task.acceptance_criteria.length === 0) {
              errors.push(`Tarefa ${task.id} sem acceptance_criteria`);
            }
            if (Array.isArray(task.files_scope) && task.files_scope.length > 8) {
              warnings.push(`Tarefa ${task.id} tem ${task.files_scope.length} itens em files_scope (considere dividir para manter o diff enxuto)`);
            }
            if (!Array.isArray(task.subtasks) || task.subtasks.length === 0) {
              warnings.push(`Tarefa ${task.id} sem subtasks (recomenda-se quebrar em subtasks verticais)`);
            } else {
              for (const sub of task.subtasks) {
                if (!sub.id || !sub.title) {
                  warnings.push(`Subtask inválida na tarefa ${task.id} (esperado id e title)`);
                }
              }
            }
          }
        }
      }
      const cycleAt = detectCycle(allTasks);
      if (cycleAt) errors.push(`Ciclo detectado em depends_on envolvendo a tarefa ${cycleAt}`);

      const reqPath = join(demandDir, 'requirements.md');
      const tasksMdPath = join(demandDir, 'tasks.md');
      if (existsSync(reqPath)) {
        const reqText = readFileSync(reqPath, 'utf8');
        if (!/-\s+\[[ xX]\]/.test(reqText)) {
          errors.push('requirements.md não possui caixinhas de critério (- [ ] / - [x]) no padrão Kiro');
        }
        const { reqs, acs } = extractSpecIds(reqText);
        const covered = new Set();
        for (const t of allTasks) {
          for (const ref of t.spec_refs ?? []) covered.add(String(ref).trim());
        }
        if (existsSync(tasksMdPath)) {
          const tasksText = readFileSync(tasksMdPath, 'utf8');
          if (!/-\s+\[[ xX\-!]\]/.test(tasksText)) {
            errors.push('tasks.md não possui caixinhas de tarefas/subtasks (- [ ] / - [x]) no padrão Kiro');
          }
          const inTasks = extractSpecIds(tasksText);
          inTasks.reqs.forEach((id) => covered.add(id));
          inTasks.acs.forEach((id) => covered.add(id));
        }
        for (const req of reqs) {
          if (!covered.has(req)) warnings.push(`Requisito ${req} de requirements.md sem tarefa vinculada em tasks.md/backlog.json`);
        }
        for (const ac of acs) {
          if (!covered.has(ac)) errors.push(`Critério ${ac} de requirements.md sem cobertura em tasks.md/backlog.json`);
        }
      }

      if (checkDiff) {
        const scopes = allTasks.flatMap((t) => t.files_scope ?? []).map((s) => String(s).replace(/\\/g, '/').replace(/^\.\//, ''));
        try {
          const out = execFileSync('git', ['diff', '--name-only'], { cwd: projectRoot, encoding: 'utf8' });
          const changed = out.split('\n').map((l) => l.trim().replace(/\\/g, '/')).filter(Boolean);
          for (const file of changed) {
            if (file.startsWith(`${outputFolder}/`) || file.startsWith('.specman/')) continue;
            const inScope = scopes.some((sc) => file === sc || file.startsWith(sc.endsWith('/') ? sc : `${sc}/`) || (sc.includes('*') && file.startsWith(sc.split('*')[0])));
            if (scopes.length > 0 && !inScope) {
              warnings.push(`Arquivo alterado fora do files_scope planejado: ${file}`);
            }
          }
        } catch {
          warnings.push('Não foi possível executar git diff --name-only neste diretório.');
        }
      }
    }
  } else {
    console.log(chalk.gray('  Nenhuma demanda ativa; validando apenas contexto global.'));
  }

  for (const w of warnings) console.log(chalk.yellow(`  ! ${w}`));
  for (const e of errors) console.log(chalk.red(`  ✗ ${e}`));

  if (errors.length === 0) {
    console.log(chalk.green(`\n  ✓ Validação concluída (${warnings.length} aviso(s), 0 erro(s))\n`));
  } else {
    console.log(chalk.red(`\n  ✗ Validação falhou com ${errors.length} erro(s)\n`));
    process.exitCode = 1;
  }
}
