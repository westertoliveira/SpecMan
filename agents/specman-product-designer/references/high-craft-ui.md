# High-Craft UI Guide (Anti-Tela Genérica)

Use este guia antes de gerar qualquer `tokens.json`, `ui/<Hxx>-spec.md` ou `ui/<Hxx>-preview.html`.

## 1. Princípios contra "UI Genérica de IA"
- **Evite layouts clichês:** não gere automaticamente *hero centralizado + 3 cards iguais + gradiente roxo* quando o domínio pede tabela operacional, fluxo passo a passo, canvas ou painel focado.
- **Conteúdo real do domínio:** proibido *Lorem Ipsum*, "Metric 1 / Metric 2" ou nomes fictícios vazios. Use rótulos, números, datas, status e mensagens realistas extraídos de `PRD.md`/`requirements.md`.
- **Hierarquia intencional:** 1 ação primária clara por tela; ações secundárias discretas; informação secundária em menor contraste/peso.
- **Ritmo e escala:** use escala espacial `4px / 8px` consistente, raios de borda coerentes com o tom escolhido e escala tipográfica modular (título, subtítulo, corpo, legenda, tabular-nums para métricas/valores).

## 2. Estados e Interatividade Obrigatórios
Para cada tela/fluxo do protótipo, cubra explicitamente:
1. **`loading`:** *skeleton* que espelha a geometria real do conteúdo (não spinner isolado no centro).
2. **`empty`:** mensagem útil explicando o motivo + **1 ação clara** para sair do estado vazio.
3. **`error`:** mensagem humana sem código interno + ação de recuperação (*tentar novamente*).
4. **`success`:** estado populado com variação real (nomes curtos e longos, valores extremos, badges semânticos).
5. **Micro-estados:** `hover`, `focus-visible` (navegação por teclado), `active` e `disabled`.

## 3. Contraste, Acessibilidade e Responsividade
- Contraste mínimo **WCAG AA** (`4.5:1` texto normal, `3:1` texto grande e ícones/controles).
- Respeitar `prefers-reduced-motion` em animações e transições.
- Testar visualmente em **3 viewports**: desktop (`1440px`), tablet (`768px`) e mobile (`390px`).
- Nenhum texto truncado ou botão quebrado sem fallback explícito.

## 4. Checklist de Saída (antes do gate `design`)
- [ ] Referências, paleta, tipografia e tom do `ui/<Hxx>-brief.md` aplicados fielmente
- [ ] Tema (`light`/`dark`/ambos) e biblioteca de componentes definidos
- [ ] Zero *Lorem Ipsum* ou placeholders genéricos
- [ ] 4 estados × 3 viewports representados no protótipo
- [ ] Contraste WCAG AA e foco de teclado especificados
