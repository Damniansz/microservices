import { Inject, Injectable, NotFoundException, Scope, ServiceUnavailableException } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { Request } from 'express';
import {Producto} from '../models/producto.model.js';

@Injectable({scope: Scope.REQUEST})
export class ProductoClienteService {
    private readonly url = process.env.PRODUCTOS_URL;
    // Reenvia el JWT del usuario al servicio de productos
    constructor(@Inject(REQUEST) private readonly request: Request) {}
    async consultar(codigo: number):Promise<Producto> {
        const respuesta = await fetch(`${this.url}${codigo}`, {
            headers: { Authorization: this.request.headers.authorization ?? '' },
        });
        if (respuesta.status === 404 || respuesta.status === 400) {
            throw new NotFoundException('Producto no encontrado');
        }
        if (!respuesta.ok) {
            throw new ServiceUnavailableException('Error al consultar microservicio de productos');
        }
        return (await respuesta.json()) as Producto;
    }

}
