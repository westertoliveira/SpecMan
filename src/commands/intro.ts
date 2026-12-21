import { existsSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import chalk from 'chalk';
import { checkExistingInstallation } from '../installer/validator.js';
import { loadProjectConfig, updateTomlKey } from '../utils/config-loader.js';
import { writeFileAtomic } from '../utils/json-safe.js';
import {
  animateLearnSplash,
  animateSplash,
  clearTerminalForLogo,
  renderLearnLogo,
  renderLogo,
} from '../utils/banner.js';

export function shouldShowIntro(projectRoot: string): boolean {
  if (!existsSync(join(projectRoot, '.specman', 'state.json'))) {
    return true;
  }
  const loaded = loadProjectConfig(projectRoot);
  return loaded.config.ui?.show_intro !== false;
}

export function setIntroPreference(projectRoot: string, enabled: boolean):
  | { ok: true; show_intro: boolean; path: string }
  | { ok: false; error: string } {
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    return { ok: false, error: 'O spec-man não está instalado neste diretório.' };
  }
  const userCfgPath = join(projectRoot, '.specman', 'config.user.toml');
  const raw = existsSync(userCfgPath)
    ? readFileSync(userCfgPath, 'utf8')
    : '# Spec-Man — Preferências pessoais (não versionado no Git)\n';
  const next = updateTomlKey(raw, 'ui', 'show_intro', Boolean(enabled));
  writeFileAtomic(userCfgPath, next);
  return { ok: true, show_intro: Boolean(enabled), path: '.specman/config.user.toml' };
}

export default async function introCommand(args: string[] = []): Promise<void> {
  const jsonOutput = args.includes('--json');
  const noAnim = args.includes('--no-anim');
  const forceLearn = args.includes('--learn');
  const forceSupervised = args.includes('--supervised') || args.includes('--control');
  const projectRoot = resolve(process.cwd());
  const sub = args.find((a) => !a.startsWith('-'))?.toLowerCase() ?? null;

  if (sub === 'on' || sub === 'enable' || sub === 'ativar') {
    const res = setIntroPreference(projectRoot, true);
    if (jsonOutput) {
      console.log(JSON.stringify(res, null, 2));
      if (!res.ok) process.exitCode = 1;
      return;
    }
    if (!res.ok) {
      console.error(chalk.red(`\n  ✗ ${res.error}\n`));
      process.exitCode = 1;
      return;
    }
    console.log(chalk.green('\n  ✓ Intro animada automática ATIVADA ao iniciar o Spec-Man.'));
    console.log(chalk.gray(`    Preferência salva em ${res.path}. Desative quando quiser com "npx @wester.toliveira/spec-man intro off".\n`));
    return;
  }

  if (sub === 'off' || sub === 'disable' || sub === 'desativar') {
    const res = setIntroPreference(projectRoot, false);
    if (jsonOutput) {
      console.log(JSON.stringify(res, null, 2));
      if (!res.ok) process.exitCode = 1;
      return;
    }
    if (!res.ok) {
      console.error(chalk.red(`\n  ✗ ${res.error}\n`));
      process.exitCode = 1;
      return;
    }
    console.log(chalk.yellow('\n  ○ Intro animada automática DESATIVADA ao iniciar o Spec-Man.'));
    console.log(chalk.gray('    Você ainda pode assistir a qualquer momento rodando "npx @wester.toliveira/spec-man intro" (ou "--learn").'));
    console.log(chalk.gray('    Para voltar a exibir ao iniciar: "npx @wester.toliveira/spec-man intro on".\n'));
    return;
  }

  if (sub === 'status') {
    const enabled = shouldShowIntro(projectRoot);
    if (jsonOutput) {
      console.log(JSON.stringify({ ok: true, show_intro: enabled }, null, 2));
      return;
    }
    console.log(chalk.bold('\n  spec-man: Preferência de Intro\n'));
    console.log(enabled
      ? chalk.green('  ✓ Exibição automática ao iniciar: ATIVA (desative com "npx @wester.toliveira/spec-man intro off")')
      : chalk.gray('  ○ Exibição automática ao iniciar: DESATIVADA (reative com "npx @wester.toliveira/spec-man intro on")'));
    console.log('');
    return;
  }

  const existing = checkExistingInstallation(projectRoot);
  const activeMode = forceLearn
    ? 'learn'
    : (forceSupervised ? 'control' : (existing.installed ? String(existing.state?.mode ?? 'control') : 'control'));

  if (jsonOutput) {
    console.log(JSON.stringify({ ok: true, mode: activeMode, show_intro: shouldShowIntro(projectRoot) }, null, 2));
    return;
  }

  clearTerminalForLogo();
  const logo = activeMode === 'learn' ? renderLearnLogo(chalk) : renderLogo(chalk);
  console.log(logo);
  console.log('');
  if (!noAnim) {
    if (activeMode === 'learn') await animateLearnSplash(chalk);
    else await animateSplash(chalk);
  }
  console.log(chalk.gray('  Dica: "npx @wester.toliveira/spec-man intro off" desativa a intro automática · use "--supervised" ou "--learn".\n'));
}
