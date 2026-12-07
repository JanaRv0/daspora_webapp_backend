import { INestApplication, BadRequestException, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { json } from 'express';
import { randomUUID } from 'crypto';
import { friendlyFieldMessage } from './error-response';
import { ApiErrorFilter } from './database-error.filter';
export function configureApp(app: INestApplication) {
  app.use(json({ limit: '1mb' }));
  app.use((req: any, res: any, next: any) => {
    req.requestId = randomUUID();
    res.setHeader('X-Request-ID', req.requestId);
    next();
  });
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.setGlobalPrefix('api');
  app.enableCors({
    origin: (process.env.CORS_ORIGINS || 'http://localhost:3000').split(',').map((s) => s.trim()),
    methods: ['GET', 'POST', 'PUT', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      exceptionFactory: (errors) => {
        const fields = Object.fromEntries(
          errors.map((e) => [
            e.property,
            [
              ...new Set(
                Object.keys(e.constraints || {}).map((c) => friendlyFieldMessage(e.property, c)),
              ),
            ],
          ]),
        );
        return new BadRequestException({ message: 'Please check the form and try again.', fields });
      },
    }),
  );
  app.useGlobalFilters(new ApiErrorFilter());
}
