#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/362d04470472ab1aa350d26d7d86032607a99b39860d1706d6664e8300a3105d/contract';
import startContract from '../../snapshots/362d04470472ab1aa350d26d7d86032607a99b39860d1706d6664e8300a3105d/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/a674b0a39c12232aa8e1f0ddb9650828f0dc92de5e564dbdd3293a075b347cdd/contract';
import endContract from '../../snapshots/a674b0a39c12232aa8e1f0ddb9650828f0dc92de5e564dbdd3293a075b347cdd/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'opinion',
        columns: [
          col('clienteId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('comentario', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('puntuacion', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('turnoId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('visible', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'opinion',
        constraint: 'opinion_turnoId_key',
        columns: ['turnoId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'opinion',
        index: 'opinion_clienteId_idx_7ae16308',
        columns: ['clienteId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'opinion',
        foreignKey: {
          name: 'opinion_turnoId_fkey',
          columns: ['turnoId'],
          references: { schema: 'public', table: 'turno', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'opinion',
        foreignKey: {
          name: 'opinion_clienteId_fkey',
          columns: ['clienteId'],
          references: { schema: 'public', table: 'usuario', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
