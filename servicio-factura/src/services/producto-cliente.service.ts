import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import {Producto} from '../models/producto.model.js';

@Injectable()
export class ProductoClienteService {
    private readonly url = process.env.PRODUCTOS_URL;

    async consultar(codigo: number):Promise<Producto> {
        const respuesta = await fetch(`${this.url}${codigo}`);
        if (respuesta.status === 404 || respuesta.status === 400) {
            throw new NotFoundException('Producto no encontrado');
        }
        if (!respuesta.ok) {
            throw new ServiceUnavailableException('Error al consultar microservicio de productos');
        }
        return (await respuesta.json()) as Producto;
    }

}
