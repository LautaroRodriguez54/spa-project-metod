#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/362d04470472ab1aa350d26d7d86032607a99b39860d1706d6664e8300a3105d/contract';
import endContract from '../../snapshots/362d04470472ab1aa350d26d7d86032607a99b39860d1706d6664e8300a3105d/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/363bf11467cbc152d6bb077a4d6d57a178705d1a712f84580994b18dfc837e54/contract';
import startContract from '../../snapshots/363bf11467cbc152d6bb077a4d6d57a178705d1a712f84580994b18dfc837e54/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    // Solo cambia el codec de createdAt/expiresAt de Sesion; PostgreSQL mantiene timestamptz.
    return [];
  }
}

MigrationCLI.run(import.meta.url, M);
