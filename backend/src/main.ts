import { randomUUID } from 'node:crypto';
import { ForbiddenException, Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module';

const logger = new Logger('HTTP');

export function configureApp(app: NestExpressApplication) {
  const express = app.getHttpAdapter().getInstance();
  express.disable('x-powered-by');
  const proxyHops = Number(app.get(ConfigService).get('TRUST_PROXY_HOPS', '0'));
  if (Number.isSafeInteger(proxyHops) && proxyHops > 0)
    express.set('trust proxy', proxyHops);

  app.use(cookieParser());
  app.use((req: Request, res: Response, next: NextFunction) => {
    const requestId = randomUUID();
    const started = performance.now();
    res.setHeader('X-Request-Id', requestId);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    res.once('finish', () => {
      const details = JSON.stringify({
        requestId,
        method: req.method,
        status: res.statusCode,
        durationMs: Math.round(performance.now() - started),
      });
      if (res.statusCode >= 500) logger.error(details);
      else if (res.statusCode !== 200 && res.statusCode !== 304)
        logger.log(details);
    });

    const safeMethod = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    const fetchSite = req.get('Sec-Fetch-Site');
    if (!safeMethod && fetchSite && fetchSite !== 'same-origin') {
      const error = new ForbiddenException('같은 사이트에서 요청해주세요.');
      res.status(error.getStatus()).json(error.getResponse());
      return;
    }
    next();
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableShutdownHooks();
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);
  await app.listen(Number(process.env.PORT || 3001), '0.0.0.0');
}

if (require.main === module) void bootstrap();
