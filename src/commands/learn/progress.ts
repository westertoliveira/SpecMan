export type LearnLevel = 'beginner' | 'guided' | 'practice';
export type LearnInputKind = 'project' | 'demand' | 'technology' | 'topic';

export const KNOWN_LEARN_SUBCOMMANDS = new Set<string>([
  'status',
  'start',
  'phase',
  'level',
  'generate',
  'hint',
  'seal',
  'solution',
  'checkpoint',
  'complete',
  'error',
  'review',
]);

export function slugifyLearn(text: unknown): string {
  return (
    String(text ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 36) || 'estudo'
  );
}

export function inferLearnInputKind(
  rawText = '',
  options: { from?: string | null; stack?: string } = {}
): LearnInputKind {
  if (options.from) return 'project';
  const clean = String(rawText || '').trim();
  const lower = clean.toLowerCase();
  if (/\b(projeto|app|sistema|plataforma|clonar|adaptar|microsservi[cç]o|api completa|e-commerce|saas)\b/.test(lower)) {
    return 'project';
  }
  if (/\b(criar|implementar|corrigir|adicionar|endpoint|tela|feature|bug|demanda)\b/.test(lower)) {
    return 'demand';
  }
  const words = clean.split(/\s+/).filter(Boolean);
  if (
    words.length <= 3 &&
    (options.stack ||
      /\b(java|spring|quarkus|node|typescript|react|next|python|fastapi|django|go|golang|rust|kotlin|docker|kubernetes|kafka|postgres|graphql|sql|prisma|redis|vue|angular)\b/i.test(lower))
  ) {
    return 'technology';
  }
  return 'topic';
}
