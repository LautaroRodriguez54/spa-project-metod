export interface ServicioRecord {
  id: number;
  nombre: string;
  descripcion: string | null;
  duracionMinutos: number;
  precio: string;
  activo: boolean;
}

export interface ServicioResponse {
  id: number;
  nombre: string;
  descripcion: string | null;
  duracion: number;
  precio: string;
  activo: boolean;
}

export interface CrearServicioInput {
  nombre: string;
  descripcion?: string | null;
  duracion: number;
  precio: string;
}

export interface ActualizarServicioInput {
  nombre?: string;
  descripcion?: string | null;
  duracion?: number;
  precio?: string;
}
