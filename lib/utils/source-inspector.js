import { execFileSync } from 'child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { basename, join, relative, resolve } from 'path';

const IGNORED_DIRS = new Set([
  '.git',
  'node_modules',
  'target',
  'dist',
  'build',
  '.next',
  '.nuxt',
  '.venv',
  'venv',
  '__pycache__',
  'vendor',
  '.specman',
  '_sdd',
  '.idea',
  '.vscode',
  'coverage',
]);

export function isGitSourceRef(ref = '') {
  const s = String(ref || '').trim();
  if (!s) return false;
  return (
    /^(?:https?|ssh|git|file):\/\//i.test(s) ||
    /^git@[^:]+:.+/i.test(s) ||
    /\.git$/i.test(s)
  );
}

export function deriveSourceName(sourceRef = '') {
  const s = String(sourceRef || '').trim().replace(/[\\/]+$/, '');
  const cleaned = s.replace(/\.git$/i, '');
  const parts = cleaned.split(/[/:\\]/).filter(Boolean);
  return parts[parts.length - 1] || 'projeto-referencia';
}

export function detectSourceStack(rootDir) {
  const stacks = [];
  const manifests = [];
  const dependencies = [];

  const checkFile = (name) => existsSync(join(rootDir, name));

  if (checkFile('package.json')) {
    manifests.push('package.json');
    try {
      const pkg = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8'));
      const allDeps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      const depNames = Object.keys(allDeps);
      dependencies.push(...depNames.slice(0, 15));
      if (allDeps.typescript || checkFile('tsconfig.json')) stacks.push('TypeScript');
      else stacks.push('JavaScript / Node.js');
      if (allDeps.next) stacks.push('Next.js');
      else if (allDeps.react) stacks.push('React');
      if (allDeps.vue) stacks.push('Vue');
      if (allDeps['@nestjs/core']) stacks.push('NestJS');
      if (allDeps.express) stacks.push('Express');
      if (allDeps.fastify) stacks.push('Fastify');
      if (allDeps.prisma || allDeps['@prisma/client']) stacks.push('Prisma');
    } catch {
      stacks.push('Node.js');
    }
  }
  if (checkFile('pom.xml')) {
    manifests.push('pom.xml');
    const pom = readFileSync(join(rootDir, 'pom.xml'), 'utf8');
    stacks.push('Java (Maven)');
    if (/spring-boot/i.test(pom)) stacks.push('Spring Boot');
    if (/quarkus/i.test(pom)) stacks.push('Quarkus');
  }
  if (checkFile('build.gradle') || checkFile('build.gradle.kts')) {
    manifests.push(checkFile('build.gradle.kts') ? 'build.gradle.kts' : 'build.gradle');
    stacks.push('Java / Kotlin (Gradle)');
  }
  if (checkFile('pyproject.toml') || checkFile('requirements.txt')) {
    if (checkFile('pyproject.toml')) manifests.push('pyproject.toml');
    if (checkFile('requirements.txt')) manifests.push('requirements.txt');
    stacks.push('Python');
    const pyText = [
      checkFile('pyproject.toml') ? readFileSync(join(rootDir, 'pyproject.toml'), 'utf8') : '',
      checkFile('requirements.txt') ? readFileSync(join(rootDir, 'requirements.txt'), 'utf8') : '',
    ].join('\n');
    if (/fastapi/i.test(pyText)) stacks.push('FastAPI');
    if (/django/i.test(pyText)) stacks.push('Django');
    if (/flask/i.test(pyText)) stacks.push('Flask');
  }
  if (checkFile('go.mod')) {
    manifests.push('go.mod');
    stacks.push('Go');
  }
  if (checkFile('Cargo.toml')) {
    manifests.push('Cargo.toml');
    stacks.push('Rust');
  }
  if (checkFile('composer.json')) {
    manifests.push('composer.json');
    stacks.push('PHP');
  }
  if (checkFile('pubspec.yaml')) {
    manifests.push('pubspec.yaml');
    stacks.push('Flutter / Dart');
  }
  if (checkFile('Gemfile')) {
    manifests.push('Gemfile');
    stacks.push('Ruby');
  }
  if (checkFile('Dockerfile')) {
    manifests.push('Dockerfile');
  }

  return {
    stacks: [...new Set(stacks)],
    manifests,
    dependencies: [...new Set(dependencies)].slice(0, 15),
  };
}

function walkLimited(rootDir, maxDepth = 3, maxFiles = 80) {
  const topDirs = [];
  const sampleFiles = [];
  let totalFiles = 0;

  function visit(dir, depth) {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    } catch {
      return;
    }
    for (const entry of entries) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const full = join(dir, entry.name);
      const rel = relative(rootDir, full).replace(/\\/g, '/');
      if (entry.isDirectory()) {
        if (depth === 0) topDirs.push(entry.name);
        if (depth < maxDepth) visit(full, depth + 1);
      } else if (entry.isFile()) {
        totalFiles++;
        if (sampleFiles.length < maxFiles) {
          sampleFiles.push(rel);
        }
      }
    }
  }

  visit(rootDir, 0);
  return { topDirs, sampleFiles, totalFiles };
}

function readReadmeSummary(rootDir) {
  for (const name of ['README.md', 'readme.md', 'README.txt']) {
    const p = join(rootDir, name);
    if (!existsSync(p)) continue;
    try {
      const lines = readFileSync(p, 'utf8')
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('![') && !l.startsWith('<'));
      return lines.slice(0, 5).join(' ').slice(0, 260);
    } catch {
      return '';
    }
  }
  return '';
}

export function renderSourceAnalysisMarkdown(info) {
  const detectedStr = info.detected_stack.length > 0 ? info.detected_stack.join(', ') : 'não detectada automaticamente';
  const targetStr = info.target_stack || 'a definir com CTO / Arquiteto';
  const depsStr = info.dependencies.length > 0 ? info.dependencies.map((d) => `\`${d}\``).join(', ') : '*(nenhuma listada)*';
  const dirsStr = info.top_dirs.length > 0 ? info.top_dirs.map((d) => `\`${d}/\``).join(', ') : '*(raiz plana)*';
  const filesList = info.sample_files.slice(0, 30).map((f) => `- \`${f}\``).join('\n') || '- *(nenhum arquivo encontrado)*';

  return [
    `# Análise do Projeto de Referência — ${info.source_name}`,
    '',
    `> **Origem (somente leitura):** \`${info.source_ref}\` (${info.kind === 'git' ? 'repositório Git' : 'pasta local'})`,
    `> **Adaptação de Stack:** \`${detectedStr}\` → \`${targetStr}\``,
    `> **Coletado em:** ${info.collected_at}`,
    '',
    '## 1. Resumo da Origem',
    `- **Stack / Linguagens detectadas:** ${detectedStr}`,
    `- **Manifests encontrados:** ${info.manifests.length > 0 ? info.manifests.map((m) => `\`${m}\``).join(', ') : 'nenhum'}`,
    `- **Dependências principais:** ${depsStr}`,
    `- **Diretórios de topo:** ${dirsStr}`,
    `- **Total de arquivos inspecionados:** ${info.total_files}`,
    ...(info.readme_summary ? [`- **Resumo do README:** ${info.readme_summary}`] : []),
    '',
    '## 2. Mapa de Arquivos-Chave (Referência Funcional)',
    filesList,
    '',
    '## 3. Diretrizes de Adaptação Idiomática',
    `- Use este projeto **apenas como referência de domínio, fluxos e requisitos funcionais** — nunca copie código da stack antiga diretamente para o código-fonte novo.`,
    `- **Factory (Market / PO / CTO):** valide o escopo de negócio e feche o \`cto-blueprint.md\` já para a stack alvo (\`${targetStr}\`).`,
    `- **Escavador & Arquiteto:** traduza as funcionalidades observadas em \`requirements.md\` e \`design.md\` **idiomáticos em \`${targetStr}\`** (sem tradução literal anti-idiomática).`,
    `- **Planner:** fatie as tasks normalmente em \`tasks.md\` e \`backlog.json\` (mesmo corte do \`control\`).`,
    `- **Mentor (Learn):** ensine cada task do Planner diretamente em \`${targetStr}\` em \`_sdd/learn/<task-id>/lesson.md\` (nível \`beginner\` detalhado por padrão).`,
    '',
  ].join('\n');
}

export function inspectSourceProject(
  sourceRef,
  { targetDir = null, outputFolder = '.specman', targetStack = '', dryRun = false } = {}
) {
  const rawRef = String(sourceRef || '').trim();
  if (!rawRef) {
    return { ok: false, error: 'Informe uma pasta local ou URL de repositório Git em --from.' };
  }

  const isGit = isGitSourceRef(rawRef);
  let inspectDir = null;
  let tempCloneDir = null;

  try {
    if (isGit) {
      tempCloneDir = mkdtempSync(join(tmpdir(), 'specman-from-'));
      try {
        execFileSync('git', ['clone', '--depth', '1', rawRef, tempCloneDir], {
          stdio: ['ignore', 'pipe', 'pipe'],
        });
      } catch (err) {
        const msg = err.stderr ? String(err.stderr).trim().split('\n')[0] : err.message;
        return { ok: false, error: `Não foi possível clonar o repositório de referência "${rawRef}": ${msg}` };
      }
      inspectDir = tempCloneDir;
    } else {
      const resolvedLocal = resolve(rawRef);
      if (!existsSync(resolvedLocal)) {
        return { ok: false, error: `Pasta de referência não encontrada em --from: "${resolvedLocal}".` };
      }
      if (!statSync(resolvedLocal).isDirectory()) {
        return { ok: false, error: `O caminho informado em --from não é um diretório: "${resolvedLocal}".` };
      }
      inspectDir = resolvedLocal;
    }

    const detected = detectSourceStack(inspectDir);
    const tree = walkLimited(inspectDir);
    const readmeSummary = readReadmeSummary(inspectDir);
    const sourceName = deriveSourceName(rawRef);

    const info = {
      source_ref: isGit ? rawRef : resolve(rawRef),
      source_name: sourceName,
      kind: isGit ? 'git' : 'local',
      detected_stack: detected.stacks,
      manifests: detected.manifests,
      dependencies: detected.dependencies,
      top_dirs: tree.topDirs,
      sample_files: tree.sampleFiles,
      total_files: tree.totalFiles,
      readme_summary: readmeSummary,
      target_stack: targetStack || '',
      collected_at: new Date().toISOString(),
    };

    const markdown = renderSourceAnalysisMarkdown(info);
    let analysisRelPath = null;
    if (targetDir && !dryRun) {
      const refDir = join(resolve(targetDir), outputFolder, 'references');
      mkdirSync(refDir, { recursive: true });
      const outPath = join(refDir, 'source-analysis.md');
      writeFileSync(outPath, markdown, 'utf8');
      analysisRelPath = `${outputFolder}/references/source-analysis.md`;
    }

    return {
      ok: true,
      ...info,
      analysis_path: analysisRelPath,
    };
  } finally {
    if (tempCloneDir) {
      rmSync(tempCloneDir, { recursive: true, force: true });
    }
  }
}
