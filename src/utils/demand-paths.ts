import { existsSync } from 'fs';
import { join } from 'path';

export const CANONICAL_DEMANDS_DIR = 'features';
export const LEGACY_DEMANDS_DIR = 'specs';

/**
 * Normaliza o nome da pasta de saída do SpecMan (padrão: ".specman").
 */
function cleanOutputFolder(outputFolder?: string): string {
  const raw = String(outputFolder || '.specman').trim().replace(/\\/g, '/').replace(/\/+$/, '');
  return raw || '.specman';
}

/**
 * Retorna o diretório raiz canônico para novas demandas: `<projectRoot>/<outputFolder>/features`.
 */
export function getDemandsRoot(projectRoot: string, outputFolder = '.specman'): string {
  return join(projectRoot, cleanOutputFolder(outputFolder), CANONICAL_DEMANDS_DIR);
}

/**
 * Retorna o diretório raiz legado: `<projectRoot>/<outputFolder>/specs`.
 */
export function getLegacyDemandsRoot(projectRoot: string, outputFolder = '.specman'): string {
  return join(projectRoot, cleanOutputFolder(outputFolder), LEGACY_DEMANDS_DIR);
}

/**
 * Resolve o diretório de uma demanda:
 * 1. Usa `<outputFolder>/features/<demandId>` se existir.
 * 2. Senão, faz fallback para `<outputFolder>/specs/<demandId>` se existir (projetos legados).
 * 3. Senão, retorna o caminho canônico `<outputFolder>/features/<demandId>` (para criação de novas demandas).
 */
export function resolveDemandDir(projectRoot: string, outputFolder = '.specman', demandId = ''): string {
  const out = cleanOutputFolder(outputFolder);
  const canonical = join(projectRoot, out, CANONICAL_DEMANDS_DIR, demandId);
  if (existsSync(canonical)) return canonical;
  const legacy = join(projectRoot, out, LEGACY_DEMANDS_DIR, demandId);
  if (existsSync(legacy)) return legacy;
  return canonical;
}

/**
 * Retorna o caminho relativo POSIX da pasta da demanda (ex.: ".specman/features/001-checkout").
 */
export function resolveDemandRelativePath(projectRoot: string, outputFolder = '.specman', demandId = ''): string {
  const out = cleanOutputFolder(outputFolder);
  const canonical = join(projectRoot, out, CANONICAL_DEMANDS_DIR, demandId);
  if (existsSync(canonical)) return `${out}/${CANONICAL_DEMANDS_DIR}/${demandId}`;
  const legacy = join(projectRoot, out, LEGACY_DEMANDS_DIR, demandId);
  if (existsSync(legacy)) return `${out}/${LEGACY_DEMANDS_DIR}/${demandId}`;
  return `${out}/${CANONICAL_DEMANDS_DIR}/${demandId}`;
}

/**
 * Retorna true se o arquivo (caminho relativo normalizado) pertence a uma pasta de demanda (`features/` ou `specs/`).
 */
export function isDemandSpecPath(filePath: string, outputFolder = '.specman'): boolean {
  const norm = String(filePath ?? '').replace(/\\/g, '/').replace(/^\.\//, '');
  const out = cleanOutputFolder(outputFolder);
  return (
    norm.startsWith(`${out}/${CANONICAL_DEMANDS_DIR}/`) ||
    norm.startsWith(`${out}/${LEGACY_DEMANDS_DIR}/`)
  );
}
