import 'dotenv/config';
import { Temporal } from '@js-temporal/polyfill';
import postgres from '@prisma/orm-postgres/runtime';
import type { Contract } from './contract.d';
import contractJson from './contract.json' with { type: 'json' };

// Prisma usa Temporal para algunos campos; Node 24 puede no traerlo habilitado.
if (!('Temporal' in globalThis)) Object.defineProperty(globalThis, 'Temporal', { value: Temporal, configurable: true, writable: true });

export const db = postgres<Contract>({
  contractJson,
  url: process.env['DATABASE_URL']!,
});
