import { db } from '../../prisma/db.js';
import type { CreateSesionData, SesionRecord } from './auth.types.js';

type PrismaSesionRecord = {
  id: number;
  usuarioId: number;
  tokenHash: string;
  expiresAt: string;
  createdAt: string;
};

function toDomainSession(session: PrismaSesionRecord): SesionRecord {
  return {
    ...session,
    expiresAt: new Date(session.expiresAt),
    createdAt: new Date(session.createdAt),
  };
}
export interface SessionRepository {
  create(data: CreateSesionData): Promise<SesionRecord>;
  findByTokenHash(tokenHash: string): Promise<SesionRecord | null>;
  deleteByTokenHash(tokenHash: string): Promise<void>;
  deleteExpired(now?: Date): Promise<void>;
}

export class PrismaSessionRepository implements SessionRepository {
  async create(data: CreateSesionData): Promise<SesionRecord> {
    const session = await db.orm.public.Sesion.create({
      ...data,
      expiresAt: data.expiresAt.toISOString(),
    });

    return toDomainSession(session);
  }

  async findByTokenHash(tokenHash: string): Promise<SesionRecord | null> {
    const session = await db.orm.public.Sesion.where({ tokenHash }).first();

    return session ? toDomainSession(session) : null;
  }

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    await db.orm.public.Sesion.where({ tokenHash }).delete();
  }

  async deleteExpired(now: Date = new Date()): Promise<void> {
    await db.orm.public.Sesion
      .where((sesion) => sesion.expiresAt.lte(now.toISOString()))
      .delete();
  }
}

export class MemorySessionRepository implements SessionRepository {
  private nextId = 1;
  private records: SesionRecord[];

  constructor(initialRecords: SesionRecord[] = []) {
    this.records = initialRecords.map((r) => ({
      ...r,
      expiresAt: new Date(r.expiresAt),
      createdAt: new Date(r.createdAt),
    }));
  }

  async create(data: CreateSesionData): Promise<SesionRecord> {
    const sesion: SesionRecord = {
      id: this.nextId++,
      usuarioId: data.usuarioId,
      tokenHash: data.tokenHash,
      expiresAt: new Date(data.expiresAt),
      createdAt: new Date(),
    };
    this.records.push({ ...sesion });
    return { ...sesion };
  }

  async findByTokenHash(tokenHash: string): Promise<SesionRecord | null> {
    const sesion = this.records.find((r) => r.tokenHash === tokenHash);
    return sesion
      ? {
          ...sesion,
          expiresAt: new Date(sesion.expiresAt),
          createdAt: new Date(sesion.createdAt),
        }
      : null;
  }

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    this.records = this.records.filter((r) => r.tokenHash !== tokenHash);
  }

  async deleteExpired(now: Date = new Date()): Promise<void> {
    this.records = this.records.filter(
      (r) => r.expiresAt.getTime() > now.getTime()
    );
  }
}