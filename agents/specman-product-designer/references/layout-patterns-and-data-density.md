# Padrões de Layout e Densidade de Dados

Use este catálogo para estruturar telas reais antes de montar o protótipo interativo.

## 1. Arquitetura por Tipo de Produto

| Tipo de Tela | Esqueleto recomendado | O que destacar primeiro | Erro comum a evitar |
| :--- | :--- | :--- | :--- |
| **SaaS Workspace / Dashboard** | Sidebar fixa `240px` + Header `56px` + Canvas `max-width: 1200px` | 1 faixa de métricas-chave compacta + ação/lista principal acionável | Hero vazio empurrando os dados para baixo da dobra |
| **Tabela Operacional / CRUD** | Barra de filtros/busca + Tabela densa (`40–44px`/linha) + Drawer lateral de detalhe | Status semântico, busca rápida, ações em lote discretas | Espaçamento exagerado ou ações em modais aninhados |
| **Fluxo / Checkout / Wizard** | Layout focado sem distrações (2 colunas: passo ativo + resumo persistente) | Progresso claro, validação inline, CTA primário fixo | Esconder total/resumo ou pedir campos desnecessários |
| **Editor / Canvas / AI Studio** | Topbar fina + Painel esquerdo (contexto/layers) + Canvas central + Inspetor direito | Área de criação ocupando ≥60% da tela | Toolbars gigantes competindo com o conteúdo |
| **Onboarding / Empty Workspace** | Card centralizado editorial ou split 40/60 com preview real do produto | 1 promessa clara + 1 próximo passo concreto | Múltiplos tutoriais/carrosséis obrigatórios |
| **Mobile-First App** | Header contextual + Conteúdo em pilha + Bottom Nav (máx. 4–5 itens) | Ação principal no alcance do polegar (`>= 44px` de área clicável) | Espremer tabelas desktop em `390px` |

## 2. Ritmo Espacial e Densidade

- Base matemática: múltiplos de **`4px`** (`4, 8, 12, 16, 20, 24, 32, 48, 64`).
- **Densidade compacta** (backoffice/DevTools): padding de card `14–16px`, linha de tabela `36–40px`, gap `12px`.
- **Densidade confortável** (SaaS padrão): padding de card `20–24px`, linha de tabela `44–48px`, gap `16–20px`.
- **Densidade espaçosa** (editorial/B2C): padding de card `28–36px`, seções `48–64px`, gap `24px`.
- Agrupe itens relacionados por **proximidade e alinhamento** antes de adicionar bordas ou divisórias extras.

## 3. Realismo de Copy e Dados (PT-BR)

- Use nomes brasileiros plausíveis, empresas realistas e termos exatos do domínio da feature (`requirements.md` / `PRD.md`).
- Inclua **variação real**: 1 título curto, 1 título longo (testando quebra/truncamento), 1 valor zero/alto, 1 data recente e 1 antiga.
- Formate valores em `R$ 1.240,50`, datas em `25 dez 2026` (ou `DD/MM/YYYY`), e horários no padrão 24h.
- Textos de botão sempre em **verbo + objeto** (*"Publicar relatório"*, *"Aprovar revisão"*, *"Conectar repositório"* — nunca apenas *"OK"* ou *"Enviar"*).
