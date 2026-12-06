import fastify from "fastify";
import { sequelize } from "./src/config/database";
import { clienteRouter } from "./src/routes/cliente.routes";
//Documentacion Swagger
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import jwt from "jsonwebtoken";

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

// No confiar en peticiones internas, toda ruta de la API exige un JWT válido
app.addHook("onRequest", async (req, reply) => {
    if (req.url.startsWith("/docs")) return;
    try {
        const token = (req.headers.authorization ?? "").replace(/^Bearer /, "");
        jwt.verify(token, process.env.JWT_SECRET as string, { algorithms: ["HS256"] });
    } catch {
        return reply.code(401).send({ error: "Token inválido o ausente" });
    }
});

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