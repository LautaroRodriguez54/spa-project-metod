#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/363bf11467cbc152d6bb077a4d6d57a178705d1a712f84580994b18dfc837e54/contract';
import endContract from '../../snapshots/363bf11467cbc152d6bb077a4d6d57a178705d1a712f84580994b18dfc837e54/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/616baeac43fd202dd1033a957e08f649f2f467941be285bd91c7a794e1fdf56a/contract';
import startContract from '../../snapshots/616baeac43fd202dd1033a957e08f649f2f467941be285bd91c7a794e1fdf56a/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'sesion',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('expiresAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('tokenHash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('usuarioId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'sesion',
        constraint: 'sesion_tokenHash_key',
        columns: ['tokenHash'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'sesion',
        index: 'sesion_expiresAt_idx_6b6b8c10',
        columns: ['expiresAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'sesion',
        index: 'sesion_usuarioId_idx_5f01c7d6',
        columns: ['usuarioId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'sesion',
        foreignKey: {
          name: 'sesion_usuarioId_fkey',
          columns: ['usuarioId'],
          references: { schema: 'public', table: 'usuario', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
