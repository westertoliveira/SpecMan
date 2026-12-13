import { existsSync, readFileSync } from 'fs';
import { validateAgainstSchema } from '../utils/schema-validator.js';

const PLACEHOLDER_RE = /^(?:\.\.\.|n\/a|nenhum|nenhuma|todo|tbd|\?\?\?|\(ex\.|\*\(.*\)\*)$/i;

function isMeaningful(val) {
  const s = String(val ?? '').trim();
  if (!s || s.length < 3) return false;
  if (PLACEHOLDER_RE.test(s)) return false;
  if (/^\*\([^)]+\)\*$/.test(s)) return false;
  return true;
}

function extractInlineField(text, labelRegex) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  for (const line of lines) {
    const m = line.match(new RegExp(`^\\s*-\\s*\\*\\*${labelRegex}\\s*:?\\*\\*\\s*:?\\s*(.*)$`, 'i'));
    if (m) return m[1].trim();
  }
  return '';
}

function extractBulletListField(text, labelRegex) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const items = [];
  let capturing = false;
  let baseIndent = 0;

  for (const line of lines) {
    const headerMatch = line.match(new RegExp(`^(\\s*)-\\s*\\*\\*${labelRegex}\\s*:?\\*\\*\\s*:?\\s*(.*)$`, 'i'));
    if (headerMatch) {
      capturing = true;
      baseIndent = headerMatch[1].length;
      const inline = headerMatch[2].trim();
      if (isMeaningful(inline) && !/^nenhum[a]?$/i.test(inline)) {
        items.push(inline);
      }
      continue;
    }

    if (capturing) {
      if (/^#{1,6}\s+/.test(line) || /^\s*-\s*\*\*[A-Za-zÀ-ÿ]/.test(line)) {
        capturing = false;
        continue;
      }
      const subMatch = line.match(/^(\s*)-\s+(.*)$/);
      if (subMatch && subMatch[1].length > baseIndent) {
        const val = subMatch[2].trim();
        if (isMeaningful(val) && !/^nenhum[a]?$/i.test(val)) {
          items.push(val);
        }
      }
    }
  }
  return items;
}

export function parseEvidenceMarkdown(text) {
  return {
    dor_observada: extractInlineField(text, 'Dor observada'),
    quem_sofre: extractInlineField(text, 'Quem sofre a dor'),
    como_resolve_hoje: extractInlineField(text, 'Como resolve hoje'),
    custo_atual_da_dor: extractInlineField(text, 'Custo atual da dor'),
    entrevistas_realizadas: extractBulletListField(text, 'Entrevistas realizadas'),
    fontes_externas: extractBulletListField(text, 'Fontes externas'),
    concorrentes: extractBulletListField(text, 'Concorrentes'),
    teste_de_preco: extractInlineField(text, 'Teste de pre[çc]o'),
    primeiros_10_clientes: extractInlineField(text, 'Primeiros 10 clientes(?: poss[íi]veis)?'),
    hipotese_monetizacao: extractInlineField(text, 'Hip[óo]tese de monetiza[çc][ãa]o'),
    metrica_sucesso_mvp: extractInlineField(text, 'M[ée]trica de sucesso do MVP'),
    criterio_matar_ou_pivotar: extractInlineField(text, 'Crit[ée]rio de matar ou pivotar'),
  };
}

export function validateEvidenceFile(evidencePath) {
  if (!existsSync(evidencePath)) {
    return {
      ok: false,
      errors: ['evidence.md ausente: a fase business exige evidência de mercado/problema antes da aprovação.'],
      data: null,
    };
  }

  const raw = readFileSync(evidencePath, 'utf8');
  const data = parseEvidenceMarkdown(raw);
  const errors = [];

  const schemaCheck = validateAgainstSchema(data, 'evidence');
  if (!schemaCheck.valid) {
    for (const err of schemaCheck.errors) {
      errors.push(`evidence.md inválido: ${err}`);
    }
  }

  const scalarFields = [
    ['dor_observada', 'Dor observada'],
    ['quem_sofre', 'Quem sofre a dor'],
    ['como_resolve_hoje', 'Como resolve hoje'],
    ['custo_atual_da_dor', 'Custo atual da dor'],
    ['teste_de_preco', 'Teste de preço'],
    ['primeiros_10_clientes', 'Primeiros 10 clientes possíveis'],
    ['hipotese_monetizacao', 'Hipótese de monetização'],
    ['metrica_sucesso_mvp', 'Métrica de sucesso do MVP'],
    ['criterio_matar_ou_pivotar', 'Critério de matar ou pivotar'],
  ];

  for (const [key, label] of scalarFields) {
    if (!isMeaningful(data[key])) {
      errors.push(`evidence.md: campo "${label}" vazio ou com placeholder.`);
    }
  }

  if (data.entrevistas_realizadas.length === 0 && data.fontes_externas.length === 0) {
    errors.push('evidence.md: registre pelo menos 1 entrevista realizada OU 1 fonte externa verificável.');
  }

  if (data.concorrentes.length === 0) {
    errors.push('evidence.md: liste pelo menos 1 concorrente ou alternativa atual.');
  }

  return { ok: errors.length === 0, errors: [...new Set(errors)], data };
}
