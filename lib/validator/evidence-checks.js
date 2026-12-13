import { existsSync, readFileSync } from 'fs';
import { validateAgainstSchema } from '../utils/schema-validator.js';

const PLACEHOLDER_RE = /^(?:\.\.\.|n\/a|nenhum|nenhuma|todo|tbd|\?\?\?|\(ex\.|\*\(.*\)\*)$/i;

export function isMeaningful(val) {
  const s = String(val ?? '').trim();
  if (!s || s.length < 3) return false;
  if (PLACEHOLDER_RE.test(s)) return false;
  if (/^\*\([^)]+\)\*$/.test(s)) return false;
  return true;
}

function extractInlineField(text, labelRegex) {
  const lines = String(text ?? '').replace(/\r\n/g, '\n').split('\n');
  const re = new RegExp(`^\\s*-\\s*\\*\\*${labelRegex}\\s*:?\\*\\*\\s*:?\\s*(.*)$`, 'i');
  for (const line of lines) {
    const m = line.match(re);
    if (m) return m[1].trim();
  }
  return '';
}

function hasInlineField(text, labelRegex) {
  const lines = String(text ?? '').replace(/\r\n/g, '\n').split('\n');
  const re = new RegExp(`^\\s*-\\s*\\*\\*${labelRegex}\\s*:?\\*\\*\\s*:?`, 'i');
  return lines.some((line) => re.test(line));
}

function extractBulletListField(text, labelRegex) {
  const lines = String(text ?? '').replace(/\r\n/g, '\n').split('\n');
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

function extractSectionLines(text, headingRegex) {
  const lines = String(text ?? '').replace(/\r\n/g, '\n').split('\n');
  let capturing = false;
  let headingLevel = 0;
  const collected = [];

  for (const line of lines) {
    const hMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (hMatch) {
      if (capturing && hMatch[1].length <= headingLevel) {
        break;
      }
      if (!capturing && headingRegex.test(hMatch[2])) {
        capturing = true;
        headingLevel = hMatch[1].length;
        continue;
      }
    }
    if (capturing) {
      collected.push(line);
    }
  }

  return { found: capturing, lines: collected };
}

function sectionHasMeaningfulContent(text, headingRegex, inlineLabelRegex = null) {
  const sec = extractSectionLines(text, headingRegex);
  if (sec.found) {
    for (const rawLine of sec.lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('>') || line.startsWith('<!--') || /^#{1,6}\s+/.test(line)) continue;
      // Strip bullet and bold label prefix if present
      const stripped = line
        .replace(/^-\s*\*\*[^*]+\*\*\s*:?\s*/, '')
        .replace(/^-\s+/, '')
        .trim();
      if (isMeaningful(stripped)) return true;
    }
    return false;
  }
  if (inlineLabelRegex) {
    const inlineVal = extractInlineField(text, inlineLabelRegex);
    if (isMeaningful(inlineVal)) return true;
    const listVals = extractBulletListField(text, inlineLabelRegex);
    if (listVals.length > 0) return true;
  }
  return false;
}

export function parseEvidenceMarkdown(text) {
  const raw = String(text ?? '');
  return {
    dor_observada: extractInlineField(raw, 'Dor observada(?:\\s*\\([^)]*\\))?'),
    quem_sofre: extractInlineField(raw, 'Quem sofre a dor(?:\\s*\\([^)]*\\))?'),
    como_resolve_hoje: extractInlineField(raw, 'Como resolve hoje(?:\\s*\\([^)]*\\))?'),
    custo_atual_da_dor: extractInlineField(raw, 'Custo atual da dor(?:\\s*\\([^)]*\\))?'),
    custo_distribuicao: extractInlineField(raw, 'Custo de distribui[çc][ãa]o(?:\\s*observado)?(?:\\s*\\([^)]*\\))?'),
    fatos_observados_presente: sectionHasMeaningfulContent(raw, /fatos?\s+observados?/i, 'Fatos?\\s+observados?'),
    hipoteses_presente: sectionHasMeaningfulContent(raw, /hip[óo]teses?/i, 'Hip[óo]teses?(?:\\s+de\\s+[^:*]+)?'),
    lacunas: extractBulletListField(raw, 'Lacunas(?:\\s+e\\s+plano\\s+de\\s+descoberta)?(?:\\s*\\([^)]*\\))?'),
    entrevistas_realizadas: extractBulletListField(raw, 'Entrevistas realizadas(?:\\s*\\([^)]*\\))?'),
    fontes_externas: extractBulletListField(raw, 'Fontes externas(?:\\s*verific[áa]veis)?(?:\\s*\\([^)]*\\))?'),
    concorrentes: extractBulletListField(raw, 'Concorrentes(?:\\s*\\([^)]*\\))?'),
    teste_de_preco: extractInlineField(raw, 'Teste de pre[çc]o(?:\\s*\\([^)]*\\))?'),
    primeiros_10_clientes: extractInlineField(raw, 'Primeiros 10 clientes(?:\\s*poss[íi]veis)?(?:\\s*\\([^)]*\\))?'),
    hipotese_monetizacao: extractInlineField(raw, 'Hip[óo]tese de monetiza[çc][ãa]o(?:\\s*\\([^)]*\\))?'),
    metrica_sucesso_mvp: extractInlineField(raw, 'M[ée]trica de sucesso do MVP(?:\\s*\\([^)]*\\))?'),
    criterio_matar_ou_pivotar: extractInlineField(raw, 'Crit[ée]rio(?:\\s+objetivo)?\\s+de\\s+matar\\s+ou\\s+pivotar(?:\\s*\\([^)]*\\))?'),
  };
}

export function validateEvidenceFile(evidencePath) {
  if (!existsSync(evidencePath)) {
    return {
      ok: false,
      errors: ['evidence.md ausente: a fase business exige evidência de mercado/problema antes da aprovação.'],
      warnings: [],
      data: null,
    };
  }

  const raw = readFileSync(evidencePath, 'utf8');
  const data = parseEvidenceMarkdown(raw);
  const errors = [];
  const warnings = [];

  const schemaCheck = validateAgainstSchema(data, 'evidence');
  if (!schemaCheck.valid) {
    for (const err of schemaCheck.errors) {
      errors.push(`evidence.md inválido: ${err}`);
    }
  }

  if (!data.fatos_observados_presente || !data.hipoteses_presente) {
    errors.push('evidence.md: separe obrigatoriamente "Fatos observados" de "Hipóteses" com conteúdo real em cada seção.');
  }

  if (hasInlineField(raw, 'Custo de distribui[çc][ãa]o(?:\\s*observado)?(?:\\s*\\([^)]*\\))?') && !isMeaningful(data.custo_distribuicao)) {
    errors.push('evidence.md: campo "Custo de distribuição" vazio ou com placeholder.');
  }

  if (!sectionHasMeaningfulContent(raw, /lacunas?/i, 'Lacunas(?:\\s+e\\s+plano\\s+de\\s+descoberta)?')) {
    warnings.push('evidence.md sem seção "Lacunas" preenchida (o que falta saber e como descobrir antes de codar).');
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

  return { ok: errors.length === 0, errors: [...new Set(errors)], warnings, data };
}

export function validateBusinessCaseFile(businessPath, evidenceData = null) {
  if (!existsSync(businessPath)) {
    return {
      ok: false,
      errors: ['business-case.md ausente para a fase business (SpecFactory)'],
      warnings: [],
    };
  }

  const text = readFileSync(businessPath, 'utf8');
  const nonQuoteLines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((l) => !l.trim().startsWith('>'));
  const cleanText = nonQuoteLines.join('\n');

  const errors = [];
  const warnings = [];

  if (!/dor|problema/i.test(cleanText)) errors.push('business-case.md sem seção de Dor do Cliente / Problema');
  if (!/p[úu]blico[- ]alvo|icp|cliente\s*n[º°o]\s*1/i.test(cleanText)) {
    errors.push('business-case.md sem definição de Público-Alvo / ICP / Cliente nº 1');
  }
  if (!/monetiza[çc][ãa]o|pricing|saas|plano|escada de pre[çc]o|oferta/i.test(cleanText)) {
    errors.push('business-case.md sem modelo de Monetização / Oferta / Escada de Preço');
  }
  if (!/mvp/i.test(cleanText)) errors.push('business-case.md sem recorte explícito de MVP');
  if (!/-\s+\[[ xX]\]/.test(cleanText)) warnings.push('business-case.md sem checklist (- [ ]) de escopo do MVP');

  // 1. Preço ancorado no gasto atual do mercado
  const anchorFieldRe = '[âa]ncora\\s+de\\s+pre[çc]o(?:\\s*\\([^)]*\\))?';
  const anchorVal = extractInlineField(cleanText, anchorFieldRe);
  const hasExplicitAnchorField = hasInlineField(cleanText, anchorFieldRe);
  const hasAnchorReference = hasExplicitAnchorField
    ? isMeaningful(anchorVal)
    : nonQuoteLines.some((line) =>
        /(?:[âa]ncora|ancorad[ao]|gasto atual|quanto j[áa] pagam|hoje paga|custo atual).*(?:R\$|US\$|\$|€|\d|concorrente|alternativa|erp|planilha|hora)/i.test(line)
      );
  if (!hasAnchorReference) {
    errors.push('business-case.md: preço sem âncora declarada no gasto atual do mercado/cliente.');
  }

  // 2. Plano de teste de preço
  const testPlanFieldRe = 'Plano\\s+de\\s+teste\\s+de\\s+pre[çc]o(?:\\s*\\([^)]*\\))?';
  const testPlanVal = extractInlineField(cleanText, testPlanFieldRe);
  const hasExplicitTestPlanField = hasInlineField(cleanText, testPlanFieldRe);
  const TEST_PLAN_METHOD_RE = /p[áa]gina de oferta|landing|pr[ée]-?venda|checkout|piloto|fora do c[íi]rculo|entrevista|sinal|proposta|test(?:ar|ado|ada|es?)\b|validad[oa]/i;
  const evPriceTest = String(evidenceData?.teste_de_preco ?? '');
  const hasPriceTestPlan = hasExplicitTestPlanField
    ? isMeaningful(testPlanVal)
    : (nonQuoteLines.some((line) => /teste\s+de\s+pre[çc]o/i.test(line) && TEST_PLAN_METHOD_RE.test(line)) ||
        (isMeaningful(evPriceTest) && TEST_PLAN_METHOD_RE.test(evPriceTest)));
  if (!hasPriceTestPlan) {
    errors.push('Fase business: preço sem plano de teste explícito (ex.: página de oferta com preço, pré-venda ou teste fora do círculo pessoal).');
  }

  // 3. Distribuição declarada
  const distFieldRe = '(?:Custo\\s+de\\s+)?Distribui[çc][ãa]o(?:\\s*\\([^)]*\\))?';
  const distVal = extractInlineField(cleanText, distFieldRe);
  const hasExplicitDistField = hasInlineField(cleanText, distFieldRe);
  const hasDistSection = sectionHasMeaningfulContent(cleanText, /distribui[çc][ãa]o/i);
  const hasEvDist = isMeaningful(evidenceData?.custo_distribuicao);
  const hasDistribution = hasExplicitDistField
    ? isMeaningful(distVal)
    : (hasDistSection ||
        hasEvDist ||
        nonQuoteLines.some((line) =>
          /(?:distribui[çc][ãa]o|licen[çc]a\s+de\s+loja|comiss[ãa]o|app\s+store|play\s+store|canal\s+de\s+distribui[çc][ãa]o)/i.test(line) &&
          isMeaningful(line.replace(/^-\s*\*\*[^*]+\*\*\s*:?\s*/, '').replace(/^-\s+/, ''))
        ));
  if (!hasDistribution) {
    errors.push('business-case.md: distribuição não declarada (informe canal, licença, comissão ou custo de distribuição).');
  }

  // 4. Métrica principal (MET-01)
  const metricFieldRe = '(?:M[ée]trica\\s+principal|North\\s+Star\\s+Metric|M[ée]trica\\s+de\\s+sucesso(?:\\s+do\\s+MVP)?)(?:\\s*\\([^)]*\\))?';
  const metricVal = extractInlineField(cleanText, metricFieldRe);
  const hasExplicitMetricField = hasInlineField(cleanText, metricFieldRe);
  const hasMetric = hasExplicitMetricField
    ? isMeaningful(metricVal)
    : nonQuoteLines.some((line) => /\bMET-01\b|m[ée]trica\s+principal|north\s+star/i.test(line) && isMeaningful(line.replace(/^-\s*\*\*[^*]+\*\*\s*:?\s*/, '')));
  if (!hasMetric) {
    errors.push('business-case.md: métrica principal (MET-01) ausente ou com placeholder.');
  }

  // 5. Critério objetivo de matar ou pivotar (KILL-01)
  const killFieldRe = '(?:Crit[ée]rio(?:\\s+objetivo)?\\s+de\\s+matar(?:\\s+ou\\s+pivotar)?|Kill\\s*\\/\\s*Pivot)(?:\\s*\\([^)]*\\))?';
  const killVal = extractInlineField(cleanText, killFieldRe);
  const hasExplicitKillField = hasInlineField(cleanText, killFieldRe);
  const hasKillPivot = hasExplicitKillField
    ? isMeaningful(killVal)
    : nonQuoteLines.some((line) => /\bKILL-01\b|matar\s+ou\s+pivotar|crit[ée]rio\s+de\s+matar|kill\/pivot/i.test(line) && isMeaningful(line.replace(/^-\s*\*\*[^*]+\*\*\s*:?\s*/, '')));
  if (!hasKillPivot) {
    errors.push('business-case.md: critério objetivo de matar ou pivotar (KILL-01) ausente ou com placeholder.');
  }

  return { ok: errors.length === 0, errors: [...new Set(errors)], warnings };
}

export function validateCtoBlueprintFile(ctoPath) {
  if (!existsSync(ctoPath)) {
    return {
      ok: false,
      errors: ['cto-blueprint.md ausente para a fase cto (SpecFactory)'],
      warnings: [],
    };
  }

  const text = readFileSync(ctoPath, 'utf8');
  const cleanText = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((l) => !l.trim().startsWith('>'))
    .join('\n');

  const errors = [];
  const warnings = [];

  if (!/stack/i.test(cleanText)) errors.push('cto-blueprint.md sem definição de Stack');
  if (!/auth|seguran[çc]a|tenant|billing/i.test(cleanText)) {
    errors.push('cto-blueprint.md sem fundação SaaS (auth/tenant/billing/segurança)');
  }
  if (!/infra|custo|deploy/i.test(cleanText)) {
    errors.push('cto-blueprint.md sem arquitetura de Infraestrutura / Custo / Deploy');
  }
  if (!/```mermaid/i.test(cleanText) && !/\bADR\b/i.test(cleanText)) {
    errors.push('cto-blueprint.md sem diagrama Mermaid ou ADRs');
  }

  // Custo e prazo de distribuição obrigatórios antes do gate cto
  const hasDistSectionOrMention = /distribui[çc][ãa]o|licen[çc]a\s+de\s+loja|comiss[ãa]o/i.test(cleanText);
  const hasTimelineOrReview = /prazo|revis[ãa]o|aprova[çc][ãa]o|dias?|semanas?|imediato|publica[çc][ãa]o/i.test(cleanText);
  const hasSupportOrInfra = /suporte|opera[çc][ãa]o|infraestrutura|infra/i.test(cleanText);
  if (!hasDistSectionOrMention || !hasTimelineOrReview || !hasSupportOrInfra) {
    errors.push(
      'cto-blueprint.md sem custo e prazo de distribuição antes do gate cto (licença de loja, comissão, revisão, infraestrutura e suporte).'
    );
  }

  return { ok: errors.length === 0, errors: [...new Set(errors)], warnings };
}
