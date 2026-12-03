import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
//Documentacion Swagger
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');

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
