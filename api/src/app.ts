import 'reflect-metadata';
import { ConsoleLogger, Module, ValidationPipe, type DynamicModule } from '@nestjs/common';
import { APP_GUARD, NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { CONFIG, type Config } from './config.js';
import { CoupleController, LoginController } from './couple/couple.controller.js';
import { Session } from './couple/session.js';
import { Db } from './db.js';
import { GuestsService } from './guests.service.js';
import { HealthController } from './health.controller.js';
import { LimitGuard } from './limit.js';
import { MessagesService } from './messages.service.js';
import { NkulService } from './nkul.service.js';
import { PublicController } from './public.controller.js';

@Module({})
export class AppModule {
  static with(config: Config): DynamicModule {
    return {
      module: AppModule,
      controllers: [HealthController, PublicController, LoginController, CoupleController],
      providers: [{ provide: CONFIG, useValue: config }, Db, GuestsService, MessagesService, NkulService, Session, { provide: APP_GUARD, useClass: LimitGuard }],
    };
  }
}

export async function createApp(config: Config, logger: false | undefined = undefined) {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.with(config), { bodyParser: false, logger: logger ?? new ConsoleLogger({ json: process.env.NODE_ENV === 'production' }) });
  app.set('trust proxy', config.trustProxy);
  app.use(helmet());
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    // A browser always names the site a change comes from. Only this one is accepted.
    if (!['GET', 'HEAD'].includes(req.method) && req.headers.origin && req.headers.origin !== config.publicOrigin) {
      res.status(403).json({ statusCode: 403, message: 'Forbidden' });
      return;
    }
    next();
  });
  app.useBodyParser('json', { limit: '20kb' });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableShutdownHooks();
  return app;
}
