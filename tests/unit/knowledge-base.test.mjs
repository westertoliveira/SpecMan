import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { execFileSync } from 'child_process';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import {
  approveKnowledgeProposal,
  ensureKnowledgeBase,
  getKnowledgeStatus,
  KB_PILLARS,
  proposeKnowledgeUpdate,
  rejectKnowledgeProposal,
} from '../../dist/commands/kb.js';
import { checkProtectedPolicyFiles } from '../../dist/validator/diff-checks.js';
import { recordReviewCycle } from '../../dist/utils/review-cycles.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BIN = resolve(__dirname, '..', '..', 'bin', 'specman.js');

test('Base de Conhecimento cria os 7 pilares e só grava decisão após aprovação humana (propose -> approve/reject)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-kb-'));
  try {
    const init = ensureKnowledgeBase(dir, '.specman');
    assert.equal(init.created.length, 7);
    for (const pillar of KB_PILLARS) {
      assert.equal(existsSync(join(dir, '.specman', 'knowledge', `${pillar}.md`)), true);
    }

    // Agente propõe atualização em security-policies (não deve editar o pilar ainda!)
    const prop = proposeKnowledgeUpdate(dir, {
      category: 'security-policies',
      title: 'Validar assinatura HMAC em todos os webhooks',
      decision: 'Todo endpoint de webhook deve validar assinatura HMAC SHA-256 antes de processar payload.',
      rationale: 'Evita spoof de eventos de pagamento.',
      author: 'specman-architect',
    });
    assert.equal(prop.ok, true);
    assert.equal(prop.id, 'KB-001');
    assert.equal(prop.status, 'PENDING_HUMAN_APPROVAL');

    const pillarBefore = readFileSync(join(dir, '.specman', 'knowledge', 'security-policies.md'), 'utf8');
    assert.equal(pillarBefore.includes('KB-001'), false);

    // Status mostra 1 proposta pendente
    const stPending = getKnowledgeStatus(dir);
    assert.equal(stPending.pendingCount, 1);

    // Humano aprova -> decisão entra na memória permanente do pilar
    const approved = approveKnowledgeProposal(dir, 'KB-001');
    assert.equal(approved.ok, true);
    const pillarAfter = readFileSync(join(dir, '.specman', 'knowledge', 'security-policies.md'), 'utf8');
    assert.ok(pillarAfter.includes('### KB-001 — Validar assinatura HMAC em todos os webhooks'));
    assert.ok(pillarAfter.includes('HMAC SHA-256'));

    // Segunda proposta rejeitada não entra no pilar
    const prop2 = proposeKnowledgeUpdate(dir, {
      category: 'approved-tech-stack',
      title: 'Adicionar lib experimental sem manutenção',
      decision: 'Usar foo-experimental@0.0.1',
    });
    assert.equal(prop2.id, 'KB-002');
    const rejected = rejectKnowledgeProposal(dir, 'KB-002', { reason: 'Sem manutenção ativa' });
    assert.equal(rejected.ok, true);
    const stackText = readFileSync(join(dir, '.specman', 'knowledge', 'approved-tech-stack.md'), 'utf8');
    assert.equal(stackText.includes('KB-002'), false);

    const stFinal = getKnowledgeStatus(dir);
    assert.equal(stFinal.pendingCount, 0);
    const secPillar = stFinal.pillars.find((p) => p.pillar === 'security-policies');
    assert.equal(secPillar.decisions, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('kb approve via CLI fora de TTY é bloqueado (agente não autoaprova KB) e diff-checks bloqueia edição direta nos pilares', () => {
  const dir = mkdtempSync(join(tmpdir(), 'specman-kb-sec-'));
  try {
    ensureKnowledgeBase(dir, '.specman');
    proposeKnowledgeUpdate(dir, {
      category: 'security-policies',
      title: 'Regra crítica',
      decision: 'Sempre validar JWT',
    });

    // 1. CLI fora de TTY deve falhar
    let blocked = false;
    try {
      execFileSync(process.execPath, [BIN, 'kb', 'approve', 'KB-001', '--json'], { cwd: dir, stdio: 'pipe' });
    } catch {
      blocked = true;
    }
    assert.equal(blocked, true, 'kb approve fora de TTY deve ser bloqueado');

    // 2. Edição direta em pilar sem gate kb_update é bloqueada por checkProtectedPolicyFiles
    const directEdit = checkProtectedPolicyFiles(
      [{ file: '.specman/knowledge/security-policies.md', status: 'M' }],
      { gatesLog: [], outputFolder: '.specman' }
    );
    assert.equal(directEdit.ok, false);
    assert.ok(directEdit.errors.some((e) => e.includes('kb_update')));

    // 3. Proposta em proposals/ é permitida sem gate
    const proposalAdd = checkProtectedPolicyFiles(
      [{ file: '.specman/knowledge/proposals/KB-001-regra.md', status: 'A' }],
      { gatesLog: [], outputFolder: '.specman' }
    );
    assert.equal(proposalAdd.ok, true);

    // 4. Contador persistente de review-cycles escala ao humano ao atingir maxCycles
    const c1 = recordReviewCycle(dir, 'D001', { artifact: 'design.md', verdict: 'REJECTED', findings: ['Falta Threat Model'], maxCycles: 2 });
    assert.equal(c1.cycle, 1);
    assert.equal(c1.escalateToHuman, false);
    const c2 = recordReviewCycle(dir, 'D001', { artifact: 'design.md', verdict: 'REJECTED', findings: ['Ainda sem mitigação IDOR'], maxCycles: 2 });
    assert.equal(c2.cycle, 2);
    assert.equal(c2.escalateToHuman, true);
    assert.equal(c2.status, 'ESCALATED_TO_HUMAN');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
