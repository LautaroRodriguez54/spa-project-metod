/** Intervalos semiabiertos: dos turnos consecutivos no se superponen. */
export interface TurnoCapacidad {
  inicio: number;
  fin: number;
  servicioId: number;
  trabajadorId: number | null;
}

export interface TrabajadorHabilitado {
  id: number;
  servicios: readonly number[];
}

export function seSuperponen(a: TurnoCapacidad, b: TurnoCapacidad): boolean {
  return a.inicio < b.fin && b.inicio < a.fin;
}

/** Comprueba si existe una asignación completa, respetando asignaciones ya fijadas. */
export function hayCapacidad(turnos: readonly TurnoCapacidad[], trabajadores: readonly TrabajadorHabilitado[]): boolean {
  const asignados = new Map<number, TurnoCapacidad[]>();
  const candidatos = turnos.map((turno) => ({
    turno,
    ids: trabajadores.filter((trabajador) =>
      trabajador.servicios.includes(turno.servicioId) &&
      (turno.trabajadorId === null || turno.trabajadorId === trabajador.id),
    ).map((trabajador) => trabajador.id),
  })).sort((a, b) => a.ids.length - b.ids.length);

  function buscar(indice: number): boolean {
    if (indice === candidatos.length) return true;
    const actual = candidatos[indice]!;
    for (const id of actual.ids) {
      const agenda = asignados.get(id) ?? [];
      if (agenda.some((otro) => seSuperponen(otro, actual.turno))) continue;
      agenda.push(actual.turno);
      asignados.set(id, agenda);
      if (buscar(indice + 1)) return true;
      agenda.pop();
    }
    return false;
  }

  return buscar(0);
}

/** Profesionales que pueden tomar el turno sin dejar otros pendientes sin cobertura. */
export function trabajadoresDisponibles(turno: TurnoCapacidad, existentes: readonly TurnoCapacidad[], trabajadores: readonly TrabajadorHabilitado[]): number[] {
  return trabajadores.filter((trabajador) => trabajador.servicios.includes(turno.servicioId) &&
    hayCapacidad([...existentes, { ...turno, trabajadorId: trabajador.id }], trabajadores)).map((trabajador) => trabajador.id);
}
