import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, tap, throwError } from 'rxjs';
import { API_URL } from './api';

export interface Sesion {
  token: string;
  usuario: string;
  rol: 'ADMINISTRADOR' | 'USUARIO';
  expiraEn: number;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  // sessionStorage, sesión se borra al cerrar la pestaña
  readonly sesion = signal<Sesion | null>(JSON.parse(sessionStorage.getItem('sesion') ?? 'null'));
  readonly esAdmin = computed(() => this.sesion()?.rol === 'ADMINISTRADOR');

  login(usuario: string, password: string) {
    return this.http.post<Sesion>(`${API_URL}/auth/login`, { usuario, password }).pipe(
      tap(sesion => {
        sessionStorage.setItem('sesion', JSON.stringify(sesion));
        this.sesion.set(sesion);
      }),
    );
  }

  logout() {
    sessionStorage.removeItem('sesion');
    this.sesion.set(null);
    this.router.navigate(['/login']);
  }
}

// Agrega el JWT a cada petición, si el token expiró (401), cierra la sesión
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.sesion()?.token;
  const peticion = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(peticion).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && !req.url.endsWith('/auth/login')) auth.logout();
      return throwError(() => err);
    }),
  );
};

export const authGuard: CanActivateFn = () =>
  inject(AuthService).sesion() ? true : inject(Router).createUrlTree(['/login']);