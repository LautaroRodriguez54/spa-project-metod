#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/616baeac43fd202dd1033a957e08f649f2f467941be285bd91c7a794e1fdf56a/contract';
import endContract from '../../snapshots/616baeac43fd202dd1033a957e08f649f2f467941be285bd91c7a794e1fdf56a/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'horarioLaboral',
        columns: [
          col('activo', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('diaSemana', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('horaFin', 'time(0)', {
            notNull: true,
            codecRef: { codecId: 'pg/time-string@1', typeParams: { precision: 0 } },
          }),
          col('horaInicio', 'time(0)', {
            notNull: true,
            codecRef: { codecId: 'pg/time-string@1', typeParams: { precision: 0 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('trabajadorId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'horarioLaboral_diaSemana_check_245f84ed',
            "\"diaSemana\" IN ('LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO')",
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'servicio',
        columns: [
          col('activo', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('descripcion', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('duracionMinutos', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('nombre', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('precio', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'trabajadorServicio',
        columns: [
          col('servicioId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('trabajadorId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['trabajadorId', 'servicioId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'turno',
        columns: [
          col('clienteId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('estado', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('fechaHoraFin', 'timestamptz(0)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1', typeParams: { precision: 0 } },
          }),
          col('fechaHoraInicio', 'timestamptz(0)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1', typeParams: { precision: 0 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('motivoCancelacion', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('servicioId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('trabajadorId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'turno_estado_check_7f0c7f43',
            "\"estado\" IN ('PENDIENTE_ASIGNACION', 'ASIGNADO', 'CONFIRMADO', 'RECHAZADO', 'CANCELADO', 'COMPLETADO')",
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'usuario',
        columns: [
          col('activo', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('apellido', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('nombre', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('passwordHash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('rol', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'usuario_rol_check_dbee3567',
            "\"rol\" IN ('CLIENTE', 'TRABAJADOR', 'ADMIN')",
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'usuario',
        constraint: 'usuario_email_key',
        columns: ['email'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'horarioLaboral',
        index: 'horarioLaboral_trabajadorId_diaSemana_idx_79549a92',
        columns: ['trabajadorId', 'diaSemana'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'horarioLaboral',
        index: 'horarioLaboral_trabajadorId_idx_84784e38',
        columns: ['trabajadorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'trabajadorServicio',
        index: 'trabajadorServicio_servicioId_idx_70be2758',
        columns: ['servicioId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'trabajadorServicio',
        index: 'trabajadorServicio_trabajadorId_idx_84784e38',
        columns: ['trabajadorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'turno',
        index: 'turno_clienteId_fechaHoraInicio_idx_4ee6b643',
        columns: ['clienteId', 'fechaHoraInicio'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'turno',
        index: 'turno_clienteId_idx_7ae16308',
        columns: ['clienteId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'turno',
        index: 'turno_servicioId_fechaHoraInicio_idx_381332d6',
        columns: ['servicioId', 'fechaHoraInicio'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'turno',
        index: 'turno_servicioId_idx_70be2758',
        columns: ['servicioId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'turno',
        index: 'turno_trabajadorId_fechaHoraInicio_idx_4eb15d60',
        columns: ['trabajadorId', 'fechaHoraInicio'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'turno',
        index: 'turno_trabajadorId_idx_84784e38',
        columns: ['trabajadorId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'horarioLaboral',
        foreignKey: {
          name: 'horarioLaboral_trabajadorId_fkey',
          columns: ['trabajadorId'],
          references: { schema: 'public', table: 'usuario', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'trabajadorServicio',
        foreignKey: {
          name: 'trabajadorServicio_trabajadorId_fkey',
          columns: ['trabajadorId'],
          references: { schema: 'public', table: 'usuario', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'trabajadorServicio',
        foreignKey: {
          name: 'trabajadorServicio_servicioId_fkey',
          columns: ['servicioId'],
          references: { schema: 'public', table: 'servicio', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'turno',
        foreignKey: {
          name: 'turno_clienteId_fkey',
          columns: ['clienteId'],
          references: { schema: 'public', table: 'usuario', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'turno',
        foreignKey: {
          name: 'turno_trabajadorId_fkey',
          columns: ['trabajadorId'],
          references: { schema: 'public', table: 'usuario', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'turno',
        foreignKey: {
          name: 'turno_servicioId_fkey',
          columns: ['servicioId'],
          references: { schema: 'public', table: 'servicio', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
