import { Routes } from '@angular/router';
import { authGuard } from './core/auth';
import { Clientes } from './pages/clientes';
import { FacturaDetalle } from './pages/factura-detalle';
import { Facturas } from './pages/facturas';
import { Login } from './pages/login';
import { Productos } from './pages/productos';

export const routes: Routes = [
  { path: 'login', component: Login },
  {
    path: '',
    canActivate: [authGuard],
    children: [
      { path: 'clientes', component: Clientes },
      { path: 'productos', component: Productos },
      { path: 'facturas', component: Facturas },
      { path: 'facturas/:codigo', component: FacturaDetalle },
      { path: '', redirectTo: 'facturas', pathMatch: 'full' },
    ],
  },
  { path: '**', redirectTo: '' },
];