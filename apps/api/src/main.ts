import "reflect-metadata";
import cookie from "@fastify/cookie";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { AppModule } from "./app.module.js";
import { appLogger } from "./common/logger.js";
import { initSentry } from "./common/sentry.js";

async function bootstrap(): Promise<void> {
  initSentry();

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ logger: false }),
    { bufferLogs: true }
  );

  await app.register(cookie);
  app.setGlobalPrefix("api");
  app.enableCors({
    origin: process.env.WEB_ORIGIN ?? "http://localhost:5173",
    credentials: true,
  });

  const port = Number(process.env.API_PORT ?? 3001);
  await app.listen(port, "0.0.0.0");
  appLogger.info({ port }, "Nata Raksa API started");
}

bootstrap().catch((err) => {
  appLogger.error({ err }, "Failed to start Nata Raksa API");
  process.exit(1);
});
