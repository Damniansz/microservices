import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
//Documentacion Swagger
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import jwt from 'jsonwebtoken';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');

    // No confiar en peticiones internas, toda ruta de la API exige un JWT válido
  app.use((req: any, res: any, next: any) => {
    if (req.path.startsWith('/docs')) return next();
    try {
      const token = (req.headers.authorization ?? '').replace(/^Bearer /, '');
      jwt.verify(token, process.env.JWT_SECRET as string, { algorithms: ['HS256'] });
      next();
    } catch {
      res.status(401).json({ message: 'Token inválido o ausente' });
    }
  });

  const ENABLE_DOCS = process.env.ENVIRONMENT === 'development';

  if (ENABLE_DOCS) {
    const config = new DocumentBuilder()
      .setTitle('API Facturas')
      .setDescription('Documentacion')
      .setVersion('1.0.0')
      .build();

    const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('docs/facturas', app, document,{
    useGlobalPrefix: false,
    jsonDocumentUrl: '/docs/facturas/json',
  });
}  

  await app.listen(process.env.PORT ?? 3003, '0.0.0.0'); //Admitir conexiones desde cualquier dirección IP
}
await bootstrap();
