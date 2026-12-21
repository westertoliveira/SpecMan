import { spawn } from 'child_process';
import { existsSync } from 'fs';
import { join, resolve } from 'path';
import chalk from 'chalk';
import { checkExistingInstallation } from '../installer/validator.js';
import { readJsonSafe } from '../utils/json-safe.js';
import { computeAddendaSourceDigest } from '../validator/addenda-checks.js';
import { generateWorkspace } from '../workspace/builder.js';

function getFlagValue(args: string[], name: string): string | null {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === name) return args[i + 1] ?? null;
    if (args[i].startsWith(`${name}=`)) return args[i].slice(name.length + 1);
  }
  return null;
}

function openFileInBrowser(filePath: string): void {
  const platform = process.platform;
  if (platform === 'win32') {
    spawn('cmd', ['/c', 'start', '', filePath], { detached: true, stdio: 'ignore' }).unref();
  } else if (platform === 'darwin') {
    spawn('open', [filePath], { detached: true, stdio: 'ignore' }).unref();
  } else {
    spawn('xdg-open', [filePath], { detached: true, stdio: 'ignore' }).unref();
  }
}

export default async function spec(args: string[] = []): Promise<void> {
  const cwd = resolve(process.cwd());
  const jsonMode = args.includes('--json');
  const sub = args.find((a) => !a.startsWith('--')) || 'workspace';

  try {
    const existing = checkExistingInstallation(cwd);
    if (!existing?.state) {
      throw new Error('Spec-Man não encontrado neste diretório. Execute "npx @wester.toliveira/spec-man install".');
    }
    const state = existing.state as Record<string, unknown>;
    const outputFolder = String(state.output_folder || '.specman');
    const demandId = getFlagValue(args, '--demand') || (typeof state.active_demand === 'string' ? state.active_demand : '');
    if (!demandId) {
      throw new Error('Nenhuma demanda ativa encontrada. Passe --demand <id>.');
    }

    if (sub !== 'workspace') {
      throw new Error(`Subcomando desconhecido: "${sub}". Use: specman spec workspace [--open] [--check] [--json]`);
    }

    if (args.includes('--check')) {
      const wsJson = join(cwd, outputFolder, 'specs', demandId, 'workspace', 'data', 'spec-workspace.json');
      if (!existsSync(wsJson)) {
        const msg = 'Workspace visual ainda não foi gerado.';
        if (jsonMode) console.log(JSON.stringify({ ok: false, stale: true, error: msg }, null, 2));
        else console.error(chalk.yellow(`\n  ⚠ ${msg}\n`));
        process.exit(1);
      }
      const ws = readJsonSafe<{ source_sha256?: string }>(wsJson);
      const current = computeAddendaSourceDigest(cwd, outputFolder, demandId);
      const stale = Boolean(ws.source_sha256 && current && ws.source_sha256 !== current);
      if (jsonMode) {
        console.log(JSON.stringify({ ok: !stale, stale, demand_id: demandId }, null, 2));
      } else {
        console.log(stale ? chalk.yellow('\n  ⚠ Workspace desatualizado.\n') : chalk.green('\n  ✓ Workspace sincronizado.\n'));
      }
      if (stale) process.exit(1);
      return;
    }

    const generated = generateWorkspace(cwd, outputFolder, demandId, state);
    if (args.includes('--open')) {
      openFileInBrowser(generated.indexPath);
    }

    if (jsonMode) {
      console.log(JSON.stringify({
        ok: true,
        demand_id: demandId,
        index_path: generated.indexPath,
        json_path: generated.jsonPath,
        js_path: generated.jsPath,
        summary: generated.payload.summary,
        theme: generated.payload.theme.name,
      }, null, 2));
      return;
    }

    console.log(chalk.green(`\n  ✓ Workspace visual offline gerado para ${demandId}:`));
    console.log(`    ${generated.indexPath}`);
    console.log(chalk.gray(`    Tema: ${generated.payload.theme.name} (${generated.payload.theme.source}) · Aditivos: ${generated.payload.summary.total}\n`));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (jsonMode) console.log(JSON.stringify({ ok: false, error: message }, null, 2));
    else console.error(chalk.red(`\n  ✖ ${message}\n`));
    process.exit(1);
  }
}
