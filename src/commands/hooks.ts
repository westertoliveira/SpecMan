import { chmodSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'fs';
import { join, resolve } from 'path';

const HOOK_START = '# spec-man:start';
const HOOK_END = '# spec-man:end';

const MANAGED_HOOK_BODY = `${HOOK_START}
# Spec-Man pre-push deterministic validation
if [ -f ".specman/state.json" ]; then
  if [ -f "./bin/specman.js" ] && [ -f "./package.json" ] && grep -q '"name": "@wester.toliveira/spec-man"' ./package.json; then
    node ./bin/specman.js validate --diff || exit 1
  else
    npx --no-install @wester.toliveira/spec-man validate --diff 2>/dev/null || npx --yes @wester.toliveira/spec-man validate --diff || exit 1
  fi
fi
${HOOK_END}`;

export interface HooksStatus {
  git_repo: boolean;
  pre_push_installed: boolean;
  path: string | null;
}

function getHookPath(projectRoot: string): string {
  return join(projectRoot, '.git', 'hooks', 'pre-push');
}

export function getHooksStatus(projectRoot: string): HooksStatus {
  const gitDir = join(projectRoot, '.git');
  if (!existsSync(gitDir)) {
    return { git_repo: false, pre_push_installed: false, path: null };
  }
  const hookPath = getHookPath(projectRoot);
  if (!existsSync(hookPath)) {
    return { git_repo: true, pre_push_installed: false, path: '.git/hooks/pre-push' };
  }
  const content = readFileSync(hookPath, 'utf8');
  return {
    git_repo: true,
    pre_push_installed: content.includes(HOOK_START) && content.includes(HOOK_END),
    path: '.git/hooks/pre-push',
  };
}

export function installPrePushHook(projectRoot: string):
  | { ok: true; action: string; path: string }
  | { ok: false; error: string } {
  const gitDir = join(projectRoot, '.git');
  if (!existsSync(gitDir)) {
    return { ok: false, error: 'Repositório Git não detectado (.git ausente).' };
  }

  const hooksDir = join(gitDir, 'hooks');
  mkdirSync(hooksDir, { recursive: true });
  const hookPath = getHookPath(projectRoot);

  let nextContent: string;
  let action = 'created';

  if (existsSync(hookPath)) {
    const existing = readFileSync(hookPath, 'utf8').replace(/\r\n/g, '\n');
    const startIdx = existing.indexOf(HOOK_START);
    const endIdx = existing.indexOf(HOOK_END);
    if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
      const before = existing.slice(0, startIdx);
      const after = existing.slice(endIdx + HOOK_END.length);
      nextContent = `${before}${MANAGED_HOOK_BODY}${after}`;
      action = 'updated';
    } else {
      nextContent = `${existing.trimEnd()}\n\n${MANAGED_HOOK_BODY}\n`;
      action = 'merged';
    }
  } else {
    nextContent = `#!/usr/bin/env sh\n\n${MANAGED_HOOK_BODY}\n`;
  }

  writeFileSync(hookPath, nextContent, 'utf8');
  if (process.platform !== 'win32') {
    try { chmodSync(hookPath, 0o755); } catch { /* ignore */ }
  }

  return { ok: true, action, path: '.git/hooks/pre-push' };
}

export function uninstallPrePushHook(projectRoot: string): {
  ok: true;
  removed: boolean;
  file_deleted?: boolean;
  path: string;
} {
  const hookPath = getHookPath(projectRoot);
  if (!existsSync(hookPath)) {
    return { ok: true, removed: false, path: '.git/hooks/pre-push' };
  }

  const existing = readFileSync(hookPath, 'utf8').replace(/\r\n/g, '\n');
  const startIdx = existing.indexOf(HOOK_START);
  const endIdx = existing.indexOf(HOOK_END);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    return { ok: true, removed: false, path: '.git/hooks/pre-push' };
  }

  const before = existing.slice(0, startIdx).trimEnd();
  const after = existing.slice(endIdx + HOOK_END.length).trimStart();
  const remaining = [before, after].filter(Boolean).join('\n\n').trim();

  if (!remaining || remaining === '#!/usr/bin/env sh' || remaining === '#!/bin/sh') {
    unlinkSync(hookPath);
    return { ok: true, removed: true, file_deleted: true, path: '.git/hooks/pre-push' };
  }

  writeFileSync(hookPath, remaining + '\n', 'utf8');
  return { ok: true, removed: true, file_deleted: false, path: '.git/hooks/pre-push' };
}

export function installPreCommitHook(projectRoot: string):
  | { ok: true; action: string; path: string }
  | { ok: false; error: string } {
  const gitDir = join(projectRoot, '.git');
  if (!existsSync(gitDir)) {
    return { ok: false, error: 'Repositório Git não detectado (.git ausente).' };
  }
  const hooksDir = join(gitDir, 'hooks');
  mkdirSync(hooksDir, { recursive: true });
  const hookPath = join(hooksDir, 'pre-commit');
  const body = `${HOOK_START}
# Spec-Man pre-commit fast deterministic checks (shift-left inner loop)
if [ -f ".specman/state.json" ]; then
  if [ -f "./bin/specman.js" ] && [ -f "./package.json" ] && grep -q '"name": "@wester.toliveira/spec-man"' ./package.json; then
    node ./bin/specman.js validate --diff || exit 1
  else
    npx --no-install @wester.toliveira/spec-man validate --diff 2>/dev/null || exit 0
  fi
fi
${HOOK_END}`;
  let nextContent: string;
  let action = 'created';
  if (existsSync(hookPath)) {
    const existing = readFileSync(hookPath, 'utf8').replace(/\r\n/g, '\n');
    const startIdx = existing.indexOf(HOOK_START);
    const endIdx = existing.indexOf(HOOK_END);
    if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
      nextContent = `${existing.slice(0, startIdx)}${body}${existing.slice(endIdx + HOOK_END.length)}`;
      action = 'updated';
    } else {
      nextContent = `${existing.trimEnd()}\n\n${body}\n`;
      action = 'merged';
    }
  } else {
    nextContent = `#!/usr/bin/env sh\n\n${body}\n`;
  }
  writeFileSync(hookPath, nextContent, 'utf8');
  if (process.platform !== 'win32') {
    try { chmodSync(hookPath, 0o755); } catch { /* ignore */ }
  }
  return { ok: true, action, path: '.git/hooks/pre-commit' };
}

export default async function hooksCommand(args: string[] = []): Promise<void> {
  const jsonOutput = args.includes('--json');
  const withPreCommit = args.includes('--pre-commit');
  const projectRoot = resolve(process.cwd());
  const sub = args.find((a) => !a.startsWith('-')) ?? 'status';

  let result: Record<string, unknown>;
  if (sub === 'install') {
    result = withPreCommit ? installPreCommitHook(projectRoot) : installPrePushHook(projectRoot);
  } else if (sub === 'uninstall' || sub === 'remove') {
    result = uninstallPrePushHook(projectRoot);
  } else if (sub === 'status') {
    result = { ok: true, ...getHooksStatus(projectRoot) };
  } else {
    result = { ok: false, error: `Subcomando inválido: "${sub}". Use: install | uninstall | status.` };
  }

  if (jsonOutput) {
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) process.exitCode = 1;
    return;
  }

  const { default: chalk } = await import('chalk');
  if (!result.ok) {
    console.error(chalk.red(`\n  ✗ ${String(result.error)}\n`));
    process.exitCode = 1;
    return;
  }

  if (sub === 'install') {
    console.log(chalk.green(`\n  ✓ Hook Git pre-push configurado (${String(result.action)}) em ${String(result.path)}`));
    console.log(chalk.gray('    Agora "npx @wester.toliveira/spec-man validate --diff" roda automaticamente antes de cada git push.\n'));
  } else if (sub === 'uninstall' || sub === 'remove') {
    console.log(result.removed
      ? chalk.cyan(`\n  ✓ Bloco Spec-Man removido de ${String(result.path)}.\n`)
      : chalk.gray('\n  Nenhum hook do Spec-Man encontrado em .git/hooks/pre-push.\n'));
  } else {
    console.log(chalk.bold('\n  spec-man: Git Hooks\n'));
    console.log(result.pre_push_installed
      ? chalk.green(`  ✓ pre-push ativo em ${String(result.path)}`)
      : chalk.gray('  ○ pre-push não instalado — rode "npx @wester.toliveira/spec-man hooks install" para ativar validação antes do push.'));
    console.log('');
  }
}
