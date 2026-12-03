import fastify from "fastify";
import { sequelize } from "./src/config/database";
import { clienteRouter } from "./src/routes/cliente.routes";
//Documentacion Swagger
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";

const app = fastify({
    logger: true
});

const ENABLE_DOCS = process.env.ENVIRONMENT === 'development';

if (ENABLE_DOCS) {
    await app.register(swagger, {
        openapi: {
            info: {
                title: 'Servicio Cliente',
                description: 'API para gestionar clientes',
                version: '1.0.0',
            },
        },
    });

    await app.register(swaggerUi, {
        routePrefix: '/docs/clientes',
    });
}

app.register(clienteRouter, { prefix: "/api" });

const PORT = Number(process.env.PORT) || 3001

const iniciar = async () => {
    try {
        await sequelize.authenticate();
        await sequelize.sync();

        await app.listen({
            port: PORT,
            host: "0.0.0.0" //Permitir todas las conexiones
        });
        console.log("Microservicio corriendo en el puerto: " + PORT);
    } catch (error) {
        app.log.error(error);
        process.exit(1);
    }
}

iniciar();