---
phase: {{PHASE_NUM}}
phase_id: "{{PHASE_ID}}"
demand_id: "{{DEMAND_ID}}"
topic: "{{TOPIC}}"
stack: "{{STACK}}"
level: "{{LEVEL}}"
---

# Fase {{PHASE_NUM}} — {{PHASE_TITLE}}

> **Modo:** `SpecLearn` (`{{LEVEL}}`) | **Stack:** `{{STACK}}` | **Assunto:** {{TOPIC}}
> **Regra do Mentor:** entregamos primeiro o mínimo real funcionando — **sem overengineering**. Cada código abaixo é completo e pronto para você digitar, executar e entender.

{{ERROR_REVIEW_BLOCK}}

## 1. Recorte da Fase (Anti-Overengineering)

- **O que vamos construir nesta fase:** {{PHASE_GOAL}}
- **Você aprenderá:**
  - *(Liste os 4 a 8 conceitos concretos praticados nesta fase)*
- **O que fica de fora agora (e por quê):**
  - *(Ex.: Sem Kafka. Sem Docker. Sem Kubernetes. Primeiro o básico funcionando.)*

## 2. Pré-requisitos Verificáveis

Instale e verifique antes de escrever a primeira linha de código:

- **Ferramentas necessárias:** *(ex.: runtime, gerenciador de pacotes, IDE)*
- **Verifique no terminal:**
```bash
# Substitua pelos comandos reais de verificação da stack {{STACK}}
# ex.: java -version && mvn -version
```

## 3. Componentes / Módulos desta Fase

### Componente 1 — *(Nome do Módulo ou Serviço)*

- **Como criar / bootstrap:** *(ex.: CLI scaffold ou https://start.spring.io)*
- **Dependências (e por que cada uma está aqui):**
  - *(Liste cada dependência e seu papel real)*
- **Estrutura de pastas:**
```text
projeto/
├── src/
│   ├── controller/
│   ├── service/
│   ├── repository/
│   └── entity/
```

#### Arquivo 1 — *(Nome e caminho do arquivo)*
```{{CODE_LANG}}
// Por quê: exemplo inicial estrutural para a Fase {{PHASE_NUM}} de {{TOPIC}}
// Substituído pelo Mentor com o código completo, limpo e executável de cada arquivo na ordem natural.
export function faseInicial() {
  return 'ok';
}
```

#### Configuração (`application.properties` / `.env` / manifesto)
- Explique cada chave na primeira aparição (porta, banco em memória, modo dev, etc.).

#### Como Rodar e Testar este Componente
```bash
{{RUN_CMD}}
```
- **Teste prático (endpoint / comando / payload real):**
  - Entrada esperada e saída esperada passo a passo.

---

## 4. Teste Final Integrado (Ponta a Ponta)

1. Suba todos os componentes/serviços desta fase nas portas configuradas.
2. Execute a chamada / fluxo principal ponta a ponta com dados reais.
3. Confirme a saída esperada no terminal ou cliente HTTP.

## 5. Fluxo Visual da Execução

```text
Entrada (Cliente / Teste)
        │
        ▼
Componente / Serviço Principal
        │
        ▼
Processamento / Regra de Negócio
        │
        ▼
Resposta Final Verificada
```

## 6. Marco de Conquista & Próximo Passo Natural

- ✅ **Neste ponto você já construiu:** *(resumo objetivo do que funciona ao final da Fase {{PHASE_NUM}})*
- **Próximo passo natural (Fase {{NEXT_PHASE_NUM}}):** {{NEXT_EVOLUTION}}
  - Quando estiver pronto: `speclearn phase next` ou `/speclearn proxima fase`.

## 7. Checkpoint com Evidência, Mini-Desafio e Fixação

- **Checkpoint real:** execute `npx @wester.toliveira/spec-man learn checkpoint --cmd "{{CHECKPOINT}}"` (ou `speclearn checkpoint --cmd "..."`).
- **Mini-Desafio de Variação (sem roteiro):** após passar o checkpoint, implemente uma pequena melhoria/validação sem código pronto e prove com teste.
- **Fixação:** responda as 3 perguntas em `.specman/learn/{{LESSON_ID}}/notes.md` e feche com `speclearn complete`.
