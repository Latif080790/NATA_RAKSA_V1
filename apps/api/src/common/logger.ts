import pino from "pino";

export const REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  "res.headers['set-cookie']",
  "*.password",
  "*.passwordHash",
  "*.token",
  "*.accessToken",
  "*.refreshToken",
  "*.magicLink",
  "*.presignedUrl",
  "*.signedUrl",
];

export const appLogger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: {
    paths: REDACT_PATHS,
    censor: "[REDACTED]",
  },
  base: {
    service: "nata-raksa-api",
    timezone: process.env.APP_TIMEZONE ?? "Asia/Makassar",
  },
});
