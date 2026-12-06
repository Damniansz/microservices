import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService, Cliente, Factura, IVA, Notificacion, Producto, redondear } from '../core/api';
import { AuthService } from '../core/auth';

interface Linea {
  cod_producto: number;
  cantidad: number;
}

@Component({
  selector: 'app-facturas',
  imports: [ReactiveFormsModule, RouterLink, DecimalPipe, DatePipe],
  template: `
    <h2>Facturas</h2>

    <form class="formulario" [formGroup]="form" (ngSubmit)="guardar()">
      <h3>Nueva factura</h3>

      <div class="fila">
        <label>Código <input formControlName="codigo" placeholder="F-001"></label>
        <label>Fecha <input type="date" formControlName="fecha"></label>
        <label>Cliente
          <select formControlName="cod_cliente">
            <option [ngValue]="0" disabled>Seleccione un cliente</option>
            @for (c of clientes(); track c.codigo) {
              <option [ngValue]="c.codigo">{{ c.nombre }}</option>
            }
          </select>
        </label>
      </div>
      @if (form.touched && form.invalid) {
        <small>Código, fecha y cliente son obligatorios</small>
      }

      <h4>Productos</h4>
      <div class="fila" [formGroup]="linea">
        <label>Producto
          <select formControlName="cod_producto">
            <option [ngValue]="0" disabled>Seleccione un producto</option>
            @for (p of productos(); track p.codigo) {
              <option [ngValue]="p.codigo">{{ p.nombre }} ({{ p.precio | number: '1.2-2' }}, stock {{ p.stock }})</option>
            }
          </select>
        </label>
        <label>Cantidad <input type="number" min="1" step="1" formControlName="cantidad"></label>
        <button type="button" (click)="agregarLinea()" [disabled]="linea.invalid">Agregar</button>
      </div>

      <table>
        <thead>
          <tr><th>Producto</th><th>Precio</th><th>Cantidad</th><th>Subtotal</th><th></th></tr>
        </thead>
        <tbody>
          @for (d of detalle(); track d.cod_producto) {
            <tr>
              <td>{{ d.nombre }}</td>
              <td>{{ d.precio | number: '1.2-2' }}</td>
              <td>{{ d.cantidad }}</td>
              <td>{{ d.subtotal | number: '1.2-2' }}</td>
              <td><button type="button" class="peligro" (click)="quitarLinea(d.cod_producto)">Quitar</button></td>
            </tr>
          } @empty {
            <tr><td colspan="5">Agregue al menos un producto</td></tr>
          }
        </tbody>
      </table>

      <div class="totales">
        <label>Descuento
          <input type="number" min="0" step="0.01" [value]="descuento()"
                 (input)="descuento.set(+$any($event.target).value || 0)">
        </label>
        <p>Total: <strong>{{ total() | number: '1.2-2' }}</strong></p>
        <p>IVA (15 %): <strong>{{ iva() | number: '1.2-2' }}</strong></p>
        <p>Total a pagar: <strong>{{ totalAPagar() | number: '1.2-2' }}</strong></p>
      </div>

      <button type="submit" [disabled]="form.invalid || lineas().length === 0">Registrar factura</button>
    </form>

    <h3>Facturas registradas</h3>
    <table>
      <thead>
        <tr><th>Código</th><th>Fecha</th><th>Cliente</th><th>Total a pagar</th><th>Acciones</th></tr>
      </thead>
      <tbody>
        @for (f of facturas(); track f.codigo) {
          <tr>
            <td>{{ f.codigo }}</td>
            <td>{{ f.fecha | date: 'dd/MM/yyyy' : 'UTC' }}</td>
            <td>{{ nombreCliente(f.cod_cliente) }}</td>
            <td>{{ f.total_a_pagar | number: '1.2-2' }}</td>
            <td class="acciones">
              <a [routerLink]="['/facturas', f.codigo]">Ver detalle</a>
              @if (auth.esAdmin()) {
                <button class="peligro" (click)="eliminar(f)">Eliminar</button>
              }
            </td>
          </tr>
        } @empty {
          <tr><td colspan="5">No hay facturas registradas</td></tr>
        }
      </tbody>
    </table>
  `,
})
export class Facturas implements OnInit {
  protected auth = inject(AuthService);
  private api = inject(ApiService);
  private notificacion = inject(Notificacion);
  private fb = inject(NonNullableFormBuilder);

  protected facturas = signal<Factura[]>([]);
  protected clientes = signal<Cliente[]>([]);
  protected productos = signal<Producto[]>([]);
  protected lineas = signal<Linea[]>([]);
  protected descuento = signal(0);

  protected form = this.fb.group({
    codigo: ['', [Validators.required, Validators.maxLength(20)]],
    fecha: [new Date().toISOString().slice(0, 10), Validators.required],
    cod_cliente: [0, Validators.min(1)],
  });

  protected linea = this.fb.group({
    cod_producto: [0, Validators.min(1)],
    cantidad: [1, [Validators.required, Validators.min(1)]],
  });

  // Cálculo automático de subtotales y totales (el backend vuelve a calcularlos al guardar)
  protected detalle = computed(() =>
    this.lineas().map(l => {
      const producto = this.productos().find(p => p.codigo === l.cod_producto);
      const precio = producto?.precio ?? 0;
      return { ...l, nombre: producto?.nombre ?? '', precio, subtotal: redondear(l.cantidad * precio) };
    }),
  );
  protected total = computed(() => redondear(this.detalle().reduce((suma, d) => suma + d.subtotal, 0)));
  protected iva = computed(() => redondear((this.total() - this.descuento()) * IVA));
  protected totalAPagar = computed(() => redondear(this.total() - this.descuento() + this.iva()));

  ngOnInit() {
    forkJoin({
      clientes: this.api.listar<Cliente>('clientes'),
      productos: this.api.listar<Producto>('productos'),
    }).subscribe({
      next: ({ clientes, productos }) => {
        this.clientes.set(clientes);
        this.productos.set(productos);
      },
      error: err => this.notificacion.error(err),
    });
    this.cargarFacturas();
  }

  cargarFacturas() {
    this.api.listar<Factura>('facturas').subscribe({
      next: facturas => this.facturas.set(facturas),
      error: err => this.notificacion.error(err),
    });
  }

  nombreCliente(codigo: number) {
    return this.clientes().find(c => c.codigo === codigo)?.nombre ?? `Cliente ${codigo}`;
  }

  agregarLinea() {
    const { cod_producto, cantidad } = this.linea.getRawValue();
    const producto = this.productos().find(p => p.codigo === cod_producto);
    const existente = this.lineas().find(l => l.cod_producto === cod_producto);
    const nuevaCantidad = cantidad + (existente?.cantidad ?? 0);

    if (!Number.isInteger(cantidad) || cantidad < 1) {
      this.notificacion.error('La cantidad debe ser un entero mayor a 0');
      return;
    }
    if (producto && nuevaCantidad > producto.stock) {
      this.notificacion.error(`Stock insuficiente: solo hay ${producto.stock} unidades de ${producto.nombre}`);
      return;
    }

    this.lineas.update(lineas =>
      existente
        ? lineas.map(l => (l.cod_producto === cod_producto ? { ...l, cantidad: nuevaCantidad } : l))
        : [...lineas, { cod_producto, cantidad }],
    );
    this.linea.reset();
  }

  quitarLinea(codProducto: number) {
    this.lineas.update(lineas => lineas.filter(l => l.cod_producto !== codProducto));
  }

  guardar() {
    if (this.descuento() < 0 || this.descuento() > this.total()) {
      this.notificacion.error('El descuento debe estar entre 0 y el total');
      return;
    }

    const { codigo, fecha, cod_cliente } = this.form.getRawValue();
    const factura = {
      codigo: codigo.trim(),
      fecha,
      cod_cliente,
      descuento: this.descuento(),
      detalles_factura: this.lineas().map((l, i) => ({ codigo: i + 1, ...l })),
    };

    this.api.crear('facturas', factura).subscribe({
      next: () => {
        this.notificacion.ok(`Factura ${factura.codigo} registrada`);
        this.form.reset();
        this.lineas.set([]);
        this.descuento.set(0);
        this.cargarFacturas();
      },
      error: err => this.notificacion.error(err),
    });
  }

  eliminar(f: Factura) {
    if (!confirm(`¿Eliminar la factura ${f.codigo}?`)) return;
    this.api.eliminar('facturas', f.codigo).subscribe({
      next: () => {
        this.notificacion.ok('Factura eliminada');
        this.cargarFacturas();
      },
      error: err => this.notificacion.error(err),
    });
  }
}