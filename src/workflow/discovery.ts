import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { resolveDemandDir } from '../utils/demand-paths.js';
import type { GateLogEntry } from '../types/specman.js';

interface ScaffoldFile {
  path: string;
  content: string;
}

function discoveryBrief(demandId: string, idea: string): string {
  return [
    `# Discovery brief — ${demandId}`,
    '',
    '## Ideia inicial',
    idea || '(descrever a ideia)',
    '',
    '## Problema e contexto',
    '- Qual problema real existe hoje?',
    '- Quem sofre com ele e em que situação?',
    '',
    '## Público e jobs',
    '- Público inicial:',
    '- Job principal:',
    '- Alternativas atuais:',
    '',
    '## Proposta de valor',
    '- Resultado esperado:',
    '- Por que agora?',
    '',
    '## Hipóteses críticas',
    '- [ ] H1:',
    '- [ ] H2:',
    '',
    '## Restrições e não-objetivos',
    '- Restrições de tempo, custo, canal ou conformidade:',
    '- O que fica fora desta validação:',
    '',
    '## Perguntas abertas',
    '- [ ] ',
    '',
    '## Referências e fontes',
    '- (concorrentes, entrevistas, links acessados e data)',
    '',
  ].join('\n');
}

function validationPlan(demandId: string): string {
  return [
    `# Plano de validação — ${demandId}`,
    '',
    '## Objetivo da validação',
    'Reduzir as hipóteses mais arriscadas antes de investir em engenharia.',
    '',
    '## Estratégia',
    '- Pesquisa de concorrentes e alternativas similares.',
    '- Avaliação explícita de tradeoffs.',
    '- Experimento ou protótipo leve para testar a proposta de valor.',
    '- Revisão humana dos resultados e decisão: continuar, pivotar ou parar.',
    '',
    '## Critérios para avançar',
    '- [ ] Hipótese principal com evidência registrada.',
    '- [ ] Tradeoffs documentados e decisão tomada.',
    '- [ ] Protótipo ou experimento avaliado por um humano.',
    '- [ ] Riscos e premissas abertas explícitos no plano de produto.',
    '',
    '## Artefatos esperados por ciclo',
    '- `research.md`: concorrentes, alternativas e fontes.',
    '- `tradeoffs.md`: opções, critérios, evidência e recomendação.',
    '- `prototype/`: protótipo, roteiro de avaliação ou experimento.',
    '- `results.md`: o que foi observado e o que mudou.',
    '- `plan.md`: hipótese do ciclo e critérios de sucesso.',
    '',
  ].join('\n');
}

function cyclePlan(cycle: number): string {
  return [
    `# Ciclo ${String(cycle).padStart(3, '0')} — plano`,
    '',
    '## Hipótese',
    '- Hipótese testável deste ciclo:',
    '',
    '## Pergunta de pesquisa',
    '- ',
    '',
    '## Experimento ou protótipo',
    '- O que será construído ou investigado:',
    '- Critérios de sucesso, antes de rodar:',
    '',
    '## Público / amostra',
    '- Como a evidência será coletada:',
    '',
    '## Resultado esperado para continuar',
    '- ',
    '',
    '## O que faria pivotar ou parar',
    '- ',
    '',
  ].join('\n');
}

function writeIfMissing(path: string, content: string): boolean {
  if (existsSync(path)) return false;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content, 'utf8');
  return true;
}

export function ensureDiscoveryScaffold(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  idea: string
): string[] {
  const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
  const discoveryDir = join(demandDir, 'discovery');
  const files: ScaffoldFile[] = [
    { path: join(discoveryDir, 'brief.md'), content: discoveryBrief(demandId, idea) },
    { path: join(discoveryDir, 'validation-plan.md'), content: validationPlan(demandId) },
    { path: join(discoveryDir, 'cycles', '001', 'plan.md'), content: cyclePlan(1) },
  ];
  const created: string[] = [];
  for (const file of files) {
    if (writeIfMissing(file.path, file.content)) {
      created.push(file.path);
    }
  }
  return created;
}

export function ensureDiscoveryCycleScaffold(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  cycle: number
): string[] {
  const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
  const path = join(demandDir, 'discovery', 'cycles', String(cycle).padStart(3, '0'), 'plan.md');
  if (!writeIfMissing(path, cyclePlan(cycle))) return [];
  return [path];
}

interface DiscoveryEvidenceRule {
  label: string;
  matches: (files: string[]) => boolean;
}

const DISCOVERY_EVIDENCE_RULES: readonly DiscoveryEvidenceRule[] = [
  {
    label: 'pesquisa de concorrentes/alternativas (research.md ou competitors.md)',
    matches: (files) => files.some((file) => /(^|\/)(research|competitors|alternatives|concorrentes)[^/]*\.(md|json|txt)$/i.test(file)),
  },
  {
    label: 'matriz de tradeoffs (tradeoffs.md)',
    matches: (files) => files.some((file) => /tradeoff/i.test(file)),
  },
  {
    label: 'protótipo ou experimento (prototype/ ou experiment.md)',
    matches: (files) => files.some((file) => /prototype|experiment|prototipo|experimento/i.test(file)),
  },
  {
    label: 'resultados do ciclo (results.md)',
    matches: (files) => files.some((file) => /(^|\/)(results|findings|resultados?)[^/]*\.(md|json|txt)$/i.test(file)),
  },
];

function collectRelativeFiles(root: string, current: string = root, prefix = ''): string[] {
  const files: string[] = [];
  if (!existsSync(current)) return files;
  for (const entry of readdirSync(current, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const abs = join(current, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectRelativeFiles(root, abs, rel));
    } else if (entry.isFile()) {
      files.push(rel);
    }
  }
  return files;
}

export interface DiscoveryEvidenceCheck {
  approvedCycles: number[];
  errors: string[];
}

/**
 * Verifica a evidência mínima de descoberta antes do plano de produto.
 * Cada ciclo aprovado (continue/pivot) precisa provar pesquisa/concorrentes,
 * tradeoffs, protótipo ou experimento e resultados observados.
 */
export function checkDiscoveryEvidence(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  gatesLog: readonly GateLogEntry[]
): DiscoveryEvidenceCheck {
  const approvedCycles = new Set<number>();
  for (const entry of gatesLog) {
    if (entry.gate !== 'discovery_review') continue;
    if (entry.decision !== 'approved' && entry.decision !== 'waived') continue;
    if (entry.outcome === 'stop') continue;
    if (typeof entry.cycle === 'number' && Number.isInteger(entry.cycle) && entry.cycle > 0) {
      approvedCycles.add(entry.cycle);
    }
  }

  const cycles = [...approvedCycles].sort((a, b) => a - b);
  if (cycles.length === 0) {
    return {
      approvedCycles: [],
      errors: [
        'nenhum ciclo de descoberta aprovado com outcome continue/pivot; aprove discovery_review antes de product_plan.',
      ],
    };
  }

  const demandDir = resolveDemandDir(projectRoot, outputFolder, demandId);
  const errors: string[] = [];
  for (const cycle of cycles) {
    const relativeDir = `discovery/cycles/${String(cycle).padStart(3, '0')}`;
    const cycleDir = join(demandDir, relativeDir);
    if (!existsSync(cycleDir)) {
      errors.push(`ciclo ${cycle}: pasta de evidências ausente em ${relativeDir}.`);
      continue;
    }
    const files = collectRelativeFiles(cycleDir);
    const missing = DISCOVERY_EVIDENCE_RULES
      .filter((rule) => !rule.matches(files))
      .map((rule) => rule.label);
    if (missing.length > 0) {
      errors.push(`ciclo ${cycle}: evidência mínima ausente — ${missing.join('; ')}.`);
    }
  }

  return { approvedCycles: cycles, errors };
}

export function assertDiscoveryEvidence(
  projectRoot: string,
  outputFolder: string,
  demandId: string,
  gatesLog: readonly GateLogEntry[]
): void {
  const check = checkDiscoveryEvidence(projectRoot, outputFolder, demandId, gatesLog);
  if (check.errors.length > 0) {
    throw new Error(
      `Gate "product_plan" bloqueado pela evidência de descoberta: ${check.errors.join(' ')}`
    );
  }
}
