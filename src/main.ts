import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { APP_CONFIG } from './config/config.module.js';
import type { AppConfig } from './config/env.js';

const app = await NestFactory.create(AppModule);
// Lets modules close connections cleanly when Docker sends SIGTERM.
app.enableShutdownHooks();

const config = app.get<AppConfig>(APP_CONFIG);
await app.listen(config.PORT, '0.0.0.0');
