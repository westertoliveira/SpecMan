const fs = require('node:fs/promises');
const path = require('node:path');

async function within(root, target) {
  const resolvedRoot = await fs.realpath(root);
  const resolved = await fs.realpath(target);
  const rel = path.relative(resolvedRoot, resolved);
  if (rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) throw new Error('Caminho fora do workspace');
  return resolved;
}

async function readJson(root, target) {
  return JSON.parse(await fs.readFile(await within(root, target), 'utf8'));
}

const asArray = (value) => Array.isArray(value) ? value : [];

function flatten(backlog) {
  return asArray(backlog.epics).flatMap(epic => asArray(epic.stories).flatMap(story => asArray(story.tasks).map(task => ({
    id: task.id || '?', title: task.title || 'Sem título', description: task.description || '',
    status: task.status || 'pending', specialty: task.specialty || '',
    epic: epic.title || epic.id || '', story: story.title || story.id || '',
    dependsOn: asArray(task.depends_on), refs: asArray(task.spec_refs), scope: asArray(task.files_scope),
    criteria: asArray(task.acceptance_criteria), agents: asArray(task.assigned_agents),
    subtasks: asArray(task.subtasks).map(sub => ({ id: sub.id || '', title: sub.title || '', done: sub.done === true || ['done', 'completed'].includes(sub.status) })),
  }))));
}

async function loadProject(root) {
  const stateFile = path.join(root, '.sdd-flow', 'state.json');
  let state;
  try { state = await readJson(root, stateFile); }
  catch (err) {
    if (err.code === 'ENOENT') return { kind: 'missing', message: 'Spec-Man não está instalado neste workspace.' };
    return { kind: 'error', message: `Não foi possível ler state.json: ${err.message}` };
  }
  const model = { kind: 'ok', project: state.project || path.basename(root), gate: state.gate_mode || 'não informado', demand: state.active_demand || null, tasks: [], documents: [], warning: '' };
  if (!model.demand) return model;
  const output = state.output_folder || '_sdd';
  if (typeof output !== 'string' || path.isAbsolute(output) || typeof model.demand !== 'string' || !model.demand || model.demand === '.' || model.demand === '..' || /[\\/]/.test(model.demand)) return { kind: 'error', message: 'Demanda ou diretório de saída inválido.' };
  const outputPath = path.resolve(root, output);
  const relativeOutput = path.relative(root, outputPath);
  if (relativeOutput === '..' || relativeOutput.startsWith(`..${path.sep}`) || path.isAbsolute(relativeOutput)) return { kind: 'error', message: 'Diretório de saída fora do workspace.' };
  let demandDir;
  for (const folder of ['specs', 'demands']) {
    try { demandDir = await within(root, path.join(outputPath, folder, model.demand)); break; }
    catch (err) { if (err.code !== 'ENOENT') return { kind: 'error', message: `Demanda inacessível: ${err.message}` }; }
  }
  if (!demandDir) { model.warning = 'Pasta da demanda ativa não encontrada.'; return model; }
  for (const name of ['requirements.md', 'bugfix.md', 'design.md', 'tasks.md', 'board.md', 'spec.md', 'plan.md', 'handoff.md', 'ci-report.md']) {
    try { const file = await within(root, path.join(demandDir, name)); model.documents.push({ name, file }); }
    catch (err) { if (err.code !== 'ENOENT') model.warning = `Documento inacessível: ${err.message}`; }
  }
  try { model.tasks = flatten(await readJson(root, path.join(demandDir, 'backlog.json'))); }
  catch (err) { model.warning = err.code === 'ENOENT' ? 'Backlog ainda não disponível.' : `Não foi possível ler backlog.json: ${err.message}`; }
  return model;
}

module.exports = { loadProject, flatten };
