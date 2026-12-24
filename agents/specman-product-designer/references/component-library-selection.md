# Seleção de Biblioteca de Componentes, Tema e Ícones

Antes de propor componentes ou escrever o protótipo, **verifique o projeto existente primeiro**.

## 1. Descoberta no Projeto Existente
1. Inspecione `package.json` (ou equivalente) e `.specman/design-system/components-catalog.md`.
2. Reutilize a stack visual já instalada antes de sugerir novas dependências (qualquer nova lib exige `dependency_approval`).

## 2. Opções Comuns (quando o projeto ainda não definiu)

| Categoria | Opções | Quando recomendar |
| :--- | :--- | :--- |
| **Styling** | Tailwind CSS, CSS Variables / Modules, Vanilla CSS Tokens | Tailwind para velocidade e consistência de tokens; CSS Modules/Variables para zero runtime/baixo acoplamento |
| **Componentes** | `shadcn/ui` (Radix + Tailwind), Radix Primitives, Mantine, Chakra UI, MUI, Ant Design, DaisyUI, DS interno | `shadcn/ui`/Radix para controle total do visual sem "cara de template"; AntD/MUI para backoffice denso corporativo |
| **Ícones** | Lucide, Phosphor, Heroicons, Tabler | Lucide para SaaS limpo; Phosphor quando precisar de pesos (`regular`/`duotone`/`fill`) |
| **Tokens** | `tokens.json` + CSS Custom Properties (`--color-*`, `--space-*`, `--radius-*`) | Sempre manter uma fonte única exportável para código e protótipo |

## 3. Primitivos Mínimos a Mapear
Garanta que o `design-system.md` / `tokens.json` defina estilo, estados e variantes para:
- `Button` (`primary`, `secondary`, `ghost`, `danger`, `loading`, `disabled`)
- `Input` / `Select` / `Textarea` (label, helper, erro, foco)
- `Card` / `Surface` (elevação/borda, padding)
- `Table` / `List` (ordenação, vazio, paginação/densidade)
- `Dialog` / `Drawer` / `Toast` (feedback e foco trap)
- `Badge` / `Status` (semântico + contraste AA)
- `EmptyState` & `Skeleton`

## 4. Registro no `ui-brief.md`
Sempre confirme no gate `design_brief`:
- Biblioteca escolhida (ou "DS existente")
- Tema (`light`, `dark` ou ambos)
- Conjunto de ícones e tipografia (display + body + mono se houver código/valores)
- Nível de motion (`sutil`, `expressivo` ou `mínimo`)
