# Checklist de Segurança (OWASP / AppSec)

- [ ] Nenhum segredo, token, senha ou chave privada no código/diff (`.env`, `.pem`, `.key`)
- [ ] Entradas externas validadas e sanitizadas (SQLi, XSS, SSRF, Path Traversal, Command Injection)
- [ ] Autenticação e autorização verificadas no servidor (menor privilégio, anti-IDOR)
- [ ] Dependências novas revisadas e aprovadas (`dependency_approval`)
- [ ] Erros e logs não expõem stacktraces internos nem dados sensíveis
- [ ] Rate limiting / proteção contra abuso em rotas públicas e de login
- [ ] `THREAT_MODEL.md` atualizado se a mudança alterar superfície de ataque
