declare module 'inquirer' {
  export interface PromptQuestion {
    type?: string;
    name: string;
    message?: string;
    default?: unknown;
    choices?: Array<unknown>;
    validate?: (input: never) => boolean | string | Promise<boolean | string>;
    [key: string]: unknown;
  }

  export interface InquirerModule {
    prompt<T extends Record<string, unknown> = Record<string, unknown>>(
      questions: PromptQuestion[]
    ): Promise<T>;
  }

  const inquirer: InquirerModule;
  export default inquirer;
}

declare module 'semver' {
  export function valid(version: string | null | undefined): string | null;
  export function gt(v1: string, v2: string): boolean;
  export function lt(v1: string, v2: string): boolean;
  export function eq(v1: string, v2: string): boolean;
  export function gte(v1: string, v2: string): boolean;
  export function lte(v1: string, v2: string): boolean;
  export function satisfies(version: string, range: string): boolean;
  export function coerce(version: string): { version: string } | null;
  const semver: {
    valid: typeof valid;
    gt: typeof gt;
    lt: typeof lt;
    eq: typeof eq;
    gte: typeof gte;
    lte: typeof lte;
    satisfies: typeof satisfies;
    coerce: typeof coerce;
  };
  export default semver;
}
