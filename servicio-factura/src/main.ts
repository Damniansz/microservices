import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');

  const config = new DocumentBuilder()
    .setTitle('API Facturas')
    .setDescription('Documentacion')
    .setVersion('1.0.0')
    .build();

  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('api/docs/facturas', app, document,{
    jsonDocumentUrl: 'api/docs/facturas/openapi.json',
  });

  await app.listen(process.env.PORT ?? 3003, '0.0.0.0'); //Admitir conexiones desde cualquier dirección IP
}
await bootstrap();
