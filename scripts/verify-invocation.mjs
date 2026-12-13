#!/usr/bin/env node
import { readdirSync, readFileSync, existsSync } from 'fs';
import { join, resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { ENGINES } from '../lib/installer/detector.js';
import { ALL_AGENTS } from '../lib/installer/prompts.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const AGENTS_DIR = join(ROOT, 'agents');
const ENGINE_TEMPLATES_DIR = join(ROOT, 'templates', 'engines');
const PKG_VERSION = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;

let errors = 0;
const fail = (msg) => { console.error(`  ✗ ${msg}`); errors++; };
const pass = (msg) => console.log(`  ✓ ${msg}`);

console.log('\n=== Verificação de Skills, Lockstep e Templates (spec-man) ===\n');

const skillDirs = readdirSync(AGENTS_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

const expectedIds = ALL_AGENTS.map((a) => a.id).sort();
if (JSON.stringify(skillDirs) !== JSON.stringify(expectedIds)) {
  fail(`Lista de pastas em agents/ difere de ALL_AGENTS.\n    agents/: ${skillDirs.join(', ')}\n    ALL_AGENTS: ${expectedIds.join(', ')}`);
} else {
  pass(`Todos os ${skillDirs.length} agentes declarados existem em agents/`);
}

let modelInvokedCount = 0;

for (const name of skillDirs) {
  const skillPath = join(AGENTS_DIR, name, 'SKILL.md');
  const yamlPath = join(AGENTS_DIR, name, 'agents', 'openai.yaml');

  if (!existsSync(skillPath)) {
    fail(`${name}: SKILL.md ausente`);
    continue;
  }
  if (!existsSync(yamlPath)) {
    fail(`${name}: agents/openai.yaml ausente`);
    continue;
  }

  const skillText = readFileSync(skillPath, 'utf8').replace(/\r\n/g, '\n');
  const fmMatch = skillText.match(/^---\n([\s\S]*?)\n---/);
  if (!fmMatch) {
    fail(`${name}: SKILL.md sem frontmatter YAML válido`);
    continue;
  }
  const fm = fmMatch[1];
  const claudeUserOnly = /^disable-model-invocation:\s*true\s*$/m.test(fm);
  const skillVerMatch = fm.match(/^\s*version:\s*"([^"]+)"\s*$/m);
  if (!skillVerMatch) {
    fail(`${name}: SKILL.md sem metadata.version`);
  } else if (skillVerMatch[1] !== PKG_VERSION) {
    fail(`${name}: versão da skill (${skillVerMatch[1]}) difere de package.json (${PKG_VERSION})`);
  }

  const yamlText = readFileSync(yamlPath, 'utf8').replace(/\r\n/g, '\n');
  const codexUserOnly = /^\s*allow_implicit_invocation:\s*false\s*$/m.test(yamlText);

  if (!/^\s*display_name:/m.test(yamlText)) fail(`${name}: openai.yaml sem display_name`);
  if (!/^\s*short_description:/m.test(yamlText)) fail(`${name}: openai.yaml sem short_description`);

  if (claudeUserOnly !== codexUserOnly) {
    fail(`${name}: DESCASAMENTO de invocação (Claude=${claudeUserOnly ? 'user' : 'model'}, Codex=${codexUserOnly ? 'user' : 'model'})`);
  }

  if (!claudeUserOnly) {
    modelInvokedCount++;
    if (name !== 'specman') {
      fail(`${name}: apenas o orquestrador "specman" deve ser model-invoked`);
    }
  }
}

if (modelInvokedCount === 1) {
  pass(`Lockstep de invocação íntegro (apenas specman é model-invoked; ${skillDirs.length - 1} skills são user/orchestrator-invoked)`);
}
pass(`Versões de todas as skills verificadas contra package.json (v${PKG_VERSION})`);

// Verificar templates de engines
for (const engine of ENGINES) {
  if (!engine.entryTemplate) continue;
  const tpl = join(ENGINE_TEMPLATES_DIR, engine.entryTemplate);
  if (!existsSync(tpl)) {
    fail(`Template ausente para engine "${engine.id}": templates/engines/${engine.entryTemplate}`);
  }
}
pass(`Templates de entrada verificados para todos os ${ENGINES.length} harnesses`);

console.log('\n' + '='.repeat(60));
console.log(errors === 0 ? 'RESULTADO: ✓ APROVADO (0 violações)\n' : `RESULTADO: ✗ ${errors} violação(ões)\n`);
process.exit(errors === 0 ? 0 : 1);
