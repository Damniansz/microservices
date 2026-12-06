import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';

// El frontend consume el API Gateway
export const API_URL = 'http://localhost:3000/api';
export const IVA = 0.15;

export interface Cliente {
  codigo: number;
  nombre: string;
  correo: string;
  direccion: string;
  telefono: string;
}

export interface Producto {
  codigo: number;
  nombre: string;
  descripcion: string;
  precio: number;
  stock: number;
}

export interface DetalleFactura {
  codigo: number;
  cod_producto: number;
  cantidad: number;
  subtotal: number;
}

export interface Factura {
  codigo: string;
  fecha: string;
  cod_cliente: number;
  total: number;
  descuento: number;
  iva: number;
  total_a_pagar: number;
  detalles_factura: DetalleFactura[];
}

type Recurso = 'clientes' | 'productos' | 'facturas';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  listar<T>(recurso: Recurso) {
    return this.http.get<T[]>(`${API_URL}/${recurso}`);
  }

  obtener<T>(recurso: Recurso, id: string | number) {
    return this.http.get<T>(`${API_URL}/${recurso}/${id}`);
  }

  crear(recurso: Recurso, datos: object) {
    return this.http.post(`${API_URL}/${recurso}`, datos);
  }

  actualizar(recurso: Recurso, id: string | number, datos: object) {
    return this.http.patch(`${API_URL}/${recurso}/${id}`, datos);
  }

  eliminar(recurso: Recurso, id: string | number) {
    return this.http.delete(`${API_URL}/${recurso}/${id}`);
  }
}

// Cada servicio responde el error con un campo distinto: detail (FastAPI), message (NestJS) o error (Fastify y Gateway)
export function mensajeError(err: unknown): string {
  if (!(err instanceof HttpErrorResponse)) return 'Error inesperado';
  if (err.status === 0) return 'No se pudo conectar con el API Gateway';
  const cuerpo = err.error;
  const texto = cuerpo?.detail ?? cuerpo?.message ?? cuerpo?.error;
  if (Array.isArray(texto)) return texto.map((d: any) => d.msg ?? d).join(', ');
  return typeof texto === 'string' ? texto : `Error ${err.status}`;
}

export const redondear = (n: number) => Math.round(n * 100) / 100;

@Injectable({ providedIn: 'root' })
export class Notificacion {
  readonly mensaje = signal<{ texto: string; tipo: 'ok' | 'error' } | null>(null);
  private temporizador?: ReturnType<typeof setTimeout>;

  ok(texto: string) {
    this.mostrar(texto, 'ok');
  }

  error(err: unknown) {
    this.mostrar(typeof err === 'string' ? err : mensajeError(err), 'error');
  }

  private mostrar(texto: string, tipo: 'ok' | 'error') {
    this.mensaje.set({ texto, tipo });
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => this.mensaje.set(null), 4000);
  }
}