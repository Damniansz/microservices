import { Component, OnInit, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService, Cliente, Notificacion } from '../core/api';
import { AuthService } from '../core/auth';

@Component({
  selector: 'app-clientes',
  imports: [ReactiveFormsModule],
  template: `
    <h2>Clientes</h2>

    @if (auth.esAdmin()) {
      <form class="formulario" [formGroup]="form" (ngSubmit)="guardar()">
        <h3>{{ editando() ? 'Editar cliente ' + editando() : 'Nuevo cliente' }}</h3>

        <label>Nombre <input formControlName="nombre"></label>
        @if (invalido('nombre')) { <small>El nombre es obligatorio</small> }

        <label>Correo <input type="email" formControlName="correo"></label>
        @if (invalido('correo')) { <small>Ingrese un correo válido</small> }

        <label>Dirección <input formControlName="direccion"></label>
        @if (invalido('direccion')) { <small>La dirección es obligatoria</small> }

        <label>Teléfono <input formControlName="telefono" maxlength="10"></label>
        @if (invalido('telefono')) { <small>El teléfono debe tener 10 dígitos</small> }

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
          <th>Código</th><th>Nombre</th><th>Correo</th><th>Dirección</th><th>Teléfono</th>
          @if (auth.esAdmin()) { <th>Acciones</th> }
        </tr>
      </thead>
      <tbody>
        @for (c of clientes(); track c.codigo) {
          <tr>
            <td>{{ c.codigo }}</td>
            <td>{{ c.nombre }}</td>
            <td>{{ c.correo }}</td>
            <td>{{ c.direccion }}</td>
            <td>{{ c.telefono }}</td>
            @if (auth.esAdmin()) {
              <td class="acciones">
                <button class="secundario" (click)="editar(c)">Editar</button>
                <button class="peligro" (click)="eliminar(c)">Eliminar</button>
              </td>
            }
          </tr>
        } @empty {
          <tr><td colspan="6">No hay clientes registrados</td></tr>
        }
      </tbody>
    </table>
  `,
})
export class Clientes implements OnInit {
  protected auth = inject(AuthService);
  private api = inject(ApiService);
  private notificacion = inject(Notificacion);

  protected clientes = signal<Cliente[]>([]);
  protected editando = signal<number | null>(null);
  protected form = inject(NonNullableFormBuilder).group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    correo: ['', [Validators.required, Validators.email]],
    direccion: ['', Validators.required],
    telefono: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
  });

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.api.listar<Cliente>('clientes').subscribe({
      next: clientes => this.clientes.set(clientes),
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
    const peticion = id ? this.api.actualizar('clientes', id, datos) : this.api.crear('clientes', datos);

    peticion.subscribe({
      next: () => {
        this.notificacion.ok(id ? 'Cliente actualizado' : 'Cliente registrado');
        this.cancelar();
        this.cargar();
      },
      error: err => this.notificacion.error(err),
    });
  }

  editar(c: Cliente) {
    this.editando.set(c.codigo);
    this.form.setValue({
      nombre: c.nombre,
      correo: c.correo ?? '',
      direccion: c.direccion ?? '',
      telefono: c.telefono ?? '',
    });
  }

  cancelar() {
    this.editando.set(null);
    this.form.reset();
  }

  eliminar(c: Cliente) {
    if (!confirm(`¿Eliminar al cliente ${c.nombre}?`)) return;
    this.api.eliminar('clientes', c.codigo).subscribe({
      next: () => {
        this.notificacion.ok('Cliente eliminado');
        this.cargar();
      },
      error: err => this.notificacion.error(err),
    });
  }
}