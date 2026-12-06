import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { mensajeError } from '../core/api';
import { AuthService } from '../core/auth';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  template: `
    <form class="formulario login" [formGroup]="form" (ngSubmit)="ingresar()">
      <h2>Iniciar sesión</h2>

      <label>Usuario
        <input formControlName="usuario" autocomplete="username">
      </label>
      @if (form.controls.usuario.touched && form.controls.usuario.invalid) {
        <small>El usuario es obligatorio</small>
      }

      <label>Contraseña
        <input type="password" formControlName="password" autocomplete="current-password">
      </label>
      @if (form.controls.password.touched && form.controls.password.invalid) {
        <small>La contraseña es obligatoria</small>
      }

      @if (error()) {
        <p class="alerta error">{{ error() }}</p>
      }

      <button type="submit" [disabled]="form.invalid || cargando()">
        {{ cargando() ? 'Ingresando...' : 'Ingresar' }}
      </button>
    </form>
  `,
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);

  protected error = signal('');
  protected cargando = signal(false);
  protected form = inject(NonNullableFormBuilder).group({
    usuario: ['', Validators.required],
    password: ['', Validators.required],
  });

  ingresar() {
    const { usuario, password } = this.form.getRawValue();
    this.cargando.set(true);
    this.error.set('');

    this.auth.login(usuario, password).subscribe({
      next: () => this.router.navigate(['/facturas']),
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        this.error.set(err.status === 401 ? 'Usuario o contraseña incorrectos' : mensajeError(err));
      },
    });
  }
}