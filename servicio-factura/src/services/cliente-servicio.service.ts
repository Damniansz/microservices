import { BadRequestException, Inject, Injectable, NotFoundException, Scope, ServiceUnavailableException } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { Request } from 'express';

@Injectable({ scope: Scope.REQUEST })
export class ClienteServicioService {
    private readonly url = process.env.CLIENTES_URL;
    // Reenvia el JWT del usuario al servicio de clientes
    constructor(@Inject(REQUEST) private readonly request: Request) {}
    async validar(codigo: number): Promise<void> {
        if (!Number.isInteger(codigo) || codigo <= 0) {
            throw new BadRequestException("Código de cliente inválido");
        }

        let respuesta: Response;

        try {
            respuesta = await fetch(`${this.url}${codigo}`, { headers: { Authorization: this.request.headers.authorization ?? '' }, });
        } catch {
            throw new ServiceUnavailableException(
                "No se pudo conectar con el servicio de clientes"
            );
        }

        if (respuesta.status === 404) {
            throw new NotFoundException("Cliente no encontrado");
        }

        if (respuesta.status === 400) {
            throw new BadRequestException(
                "No se pudo validar el cliente. Revisa que exista"
            );
        }

        if (!respuesta.ok) {
            throw new ServiceUnavailableException(
                "Error al consultar el servicio de clientes"
            );
        }
    }
}