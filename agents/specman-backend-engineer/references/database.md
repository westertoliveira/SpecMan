# Playbook: Banco de Dados e Migrations Reversíveis

Acione sempre que a task tocar schema, SQL, Prisma, Drizzle, Flyway, Liquibase, TypeORM ou Alembic.

## Regras Obrigatórias
1. **Reversibilidade:** toda migration deve prever rollback seguro (script `down` ou estratégia expand-and-contract).
2. **Índices e Constraints:** defina chaves estrangeiras, `NOT NULL`, `UNIQUE` e índices para colunas usadas em filtros/joins/multi-tenant (`tenant_id`).
3. **Mudança crítica exige gate humano:** `DROP TABLE`, `DROP COLUMN`, alteração de tipo com perda de dados ou rewrite em tabela grande **exige** `npx @wester.toliveira/spec-man gate approve db_migration` antes de prosseguir.
4. **Plano de migration:** para mudanças não triviais, registre `.specman/features/<id>/db/<Txx>-migration-plan.md` com impacto, backfill e rollback.
5. **Queries seguras:** zero concatenação de SQL; previna N+1 e garanta paginação em listagens.
