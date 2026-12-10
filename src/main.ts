import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './modules/app.module';
import { configureApp } from './common/configure-app';
import { validateStorageConfiguration } from './common/object-storage';
async function bootstrap() {
  validateStorageConfiguration();
  if (
    !process.env.JWT_SECRET ||
    process.env.JWT_SECRET.length < 32 ||
    process.env.JWT_SECRET.startsWith('replace_')
  )
    throw new Error('Set JWT_SECRET to at least 32 random characters');
  if (
    process.env.ENABLE_ANALYTICS === 'true' &&
    (!process.env.ANALYTICS_SECRET || process.env.ANALYTICS_SECRET.length < 32)
  )
    throw new Error(
      'Set ANALYTICS_SECRET to at least 32 random characters before enabling analytics',
    );
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  configureApp(app);
  await app.listen(Number(process.env.PORT || 4000), '127.0.0.1');
}
bootstrap().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
