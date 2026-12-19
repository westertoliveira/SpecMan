export function normalizePath(p: unknown): string {
  return String(p ?? '').replace(/\\/g, '/').replace(/^\.\//, '');
}

export function matchesGlob(filePath: string, rawPattern: string): boolean {
  const file = normalizePath(filePath);
  const pattern = normalizePath(rawPattern);
  if (!pattern) return false;

  if (!pattern.includes('*') && !pattern.includes('?')) {
    if (pattern.endsWith('/')) return file.startsWith(pattern);
    return file === pattern || file.startsWith(`${pattern}/`);
  }

  let regexStr = '^';
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '*') {
      if (pattern[i + 1] === '*') {
        if (pattern[i + 2] === '/') {
          regexStr += '(?:.*/)?';
          i += 2;
        } else {
          regexStr += '.*';
          i += 1;
        }
      } else {
        regexStr += '[^/]*';
      }
    } else if (ch === '?') {
      regexStr += '[^/]';
    } else if ('.+^$()|[]{}\\'.includes(ch)) {
      regexStr += `\\${ch}`;
    } else {
      regexStr += ch;
    }
  }
  regexStr += '$';

  return new RegExp(regexStr).test(file);
}
