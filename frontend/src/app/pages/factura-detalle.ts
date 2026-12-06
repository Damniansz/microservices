import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService, Cliente, Factura, Notificacion, Producto } from '../core/api';

@Component({
  selector: 'app-factura-detalle',
  imports: [RouterLink, DecimalPipe, DatePipe],
  template: `
    <a routerLink="/facturas">← Volver a facturas</a>

    @if (factura(); as f) {
      <h2>Factura {{ f.codigo }}</h2>
      <p>Fecha: {{ f.fecha | date: 'dd/MM/yyyy' : 'UTC' }}</p>
      <p>Cliente: {{ cliente()?.nombre ?? f.cod_cliente }} {{ cliente()?.correo ? '(' + cliente()?.correo + ')' : '' }}</p>

      <table>
        <thead>
          <tr><th>#</th><th>Producto</th><th>Cantidad</th><th>Subtotal</th></tr>
        </thead>
        <tbody>
          @for (d of f.detalles_factura; track d.codigo) {
            <tr>
              <td>{{ d.codigo }}</td>
              <td>{{ nombreProducto(d.cod_producto) }}</td>
              <td>{{ d.cantidad }}</td>
              <td>{{ d.subtotal | number: '1.2-2' }}</td>
            </tr>
          }
        </tbody>
      </table>

      <div class="totales">
        <p>Total: <strong>{{ f.total | number: '1.2-2' }}</strong></p>
        <p>Descuento: <strong>{{ f.descuento | number: '1.2-2' }}</strong></p>
        <p>IVA: <strong>{{ f.iva | number: '1.2-2' }}</strong></p>
        <p>Total a pagar: <strong>{{ f.total_a_pagar | number: '1.2-2' }}</strong></p>
      </div>
    } @else {
      <p>Cargando factura...</p>
    }
  `,
})
export class FacturaDetalle implements OnInit {
  // Llega desde la ruta /facturas/:codigo
  readonly codigo = input.required<string>();

  private api = inject(ApiService);
  private notificacion = inject(Notificacion);

  protected factura = signal<Factura | null>(null);
  protected cliente = signal<Cliente | null>(null);
  protected productos = signal<Producto[]>([]);

  ngOnInit() {
    forkJoin({
      factura: this.api.obtener<Factura>('facturas', this.codigo()),
      productos: this.api.listar<Producto>('productos'),
    }).subscribe({
      next: ({ factura, productos }) => {
        this.factura.set(factura);
        this.productos.set(productos);
        this.api.obtener<Cliente>('clientes', factura.cod_cliente).subscribe({
          next: cliente => this.cliente.set(cliente),
          error: () => this.cliente.set(null),
        });
      },
      error: err => this.notificacion.error(err),
    });
  }

  nombreProducto(codigo: number) {
    return this.productos().find(p => p.codigo === codigo)?.nombre ?? `Producto ${codigo} (eliminado)`;
  }
}