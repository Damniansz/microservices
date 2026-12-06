import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService, Notificacion, Producto } from '../core/api';
import { AuthService } from '../core/auth';

@Component({
  selector: 'app-productos',
  imports: [ReactiveFormsModule, DecimalPipe],
  template: `
    <h2>Productos</h2>

    @if (auth.esAdmin()) {
      <form class="formulario" [formGroup]="form" (ngSubmit)="guardar()">
        <h3>{{ editando() ? 'Editar producto ' + editando() : 'Nuevo producto' }}</h3>

        <label>Nombre <input formControlName="nombre" maxlength="20"></label>
        @if (invalido('nombre')) { <small>El nombre es obligatorio (máximo 20 caracteres)</small> }

        <label>Descripción <input formControlName="descripcion" maxlength="100"></label>
        @if (invalido('descripcion')) { <small>La descripción es obligatoria</small> }

        <label>Precio <input type="number" step="0.01" min="0" formControlName="precio"></label>
        @if (invalido('precio')) { <small>El precio no puede ser negativo</small> }

        <label>Stock <input type="number" step="1" min="0" formControlName="stock"></label>
        @if (invalido('stock')) { <small>El stock debe ser un entero mayor o igual a 0</small> }

        <div class="acciones">
          <button type="submit" [disabled]="form.invalid">Guardar</button>
          @if (editando()) {
            <button type="button" class="secundario" (click)="cancelar()">Cancelar</button>
          }
        </div>
      </form>
    }

    <table>
      <thead>
        <tr>
          <th>Código</th><th>Nombre</th><th>Descripción</th><th>Precio</th><th>Stock</th>
          @if (auth.esAdmin()) { <th>Acciones</th> }
        </tr>
      </thead>
      <tbody>
        @for (p of productos(); track p.codigo) {
          <tr>
            <td>{{ p.codigo }}</td>
            <td>{{ p.nombre }}</td>
            <td>{{ p.descripcion }}</td>
            <td>{{ p.precio | number: '1.2-2' }}</td>
            <td>{{ p.stock }}</td>
            @if (auth.esAdmin()) {
              <td class="acciones">
                <button class="secundario" (click)="editar(p)">Editar</button>
                <button class="peligro" (click)="eliminar(p)">Eliminar</button>
              </td>
            }
          </tr>
        } @empty {
          <tr><td colspan="6">No hay productos registrados</td></tr>
        }
      </tbody>
    </table>
  `,
})
export class Productos implements OnInit {
  protected auth = inject(AuthService);
  private api = inject(ApiService);
  private notificacion = inject(Notificacion);

  protected productos = signal<Producto[]>([]);
  protected editando = signal<number | null>(null);
  protected form = inject(NonNullableFormBuilder).group({
    nombre: ['', [Validators.required, Validators.maxLength(20)]],
    descripcion: ['', [Validators.required, Validators.maxLength(100)]],
    precio: [0, [Validators.required, Validators.min(0)]],
    stock: [0, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
  });

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.api.listar<Producto>('productos').subscribe({
      next: productos => this.productos.set(productos),
      error: err => this.notificacion.error(err),
    });
  }

  invalido(campo: string) {
    const control = this.form.get(campo);
    return !!control && control.invalid && control.touched;
  }

  guardar() {
    const id = this.editando();
    const datos = this.form.getRawValue();
    const peticion = id ? this.api.actualizar('productos', id, datos) : this.api.crear('productos', datos);

    peticion.subscribe({
      next: () => {
        this.notificacion.ok(id ? 'Producto actualizado' : 'Producto registrado');
        this.cancelar();
        this.cargar();
      },
      error: err => this.notificacion.error(err),
    });
  }

  editar(p: Producto) {
    this.editando.set(p.codigo);
    this.form.setValue({ nombre: p.nombre, descripcion: p.descripcion, precio: p.precio, stock: p.stock });
  }

  cancelar() {
    this.editando.set(null);
    this.form.reset();
  }

  eliminar(p: Producto) {
    if (!confirm(`¿Eliminar el producto ${p.nombre}?`)) return;
    this.api.eliminar('productos', p.codigo).subscribe({
      next: () => {
        this.notificacion.ok('Producto eliminado');
        this.cargar();
      },
      error: err => this.notificacion.error(err),
    });
  }
}