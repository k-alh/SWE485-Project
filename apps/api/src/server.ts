import { buildApp } from './app.js';
import { config } from './config.js';

const app = await buildApp();
// Load every plugin and route now, so listen() reaches the HTTP server at once.
await app.ready();

const host = process.env.HOST ?? (process.env.VERCEL ? '0.0.0.0' : '127.0.0.1');

// Deliberately not awaited. On Vercel the Node runtime replaces
// http.Server.prototype.listen with a stub that only captures the server and never
// signals "listening"; it then starts the server itself on its own port. Awaiting
// listen() there would block this module from finishing loading, and every request
// would hang until the 60 s timeout. Locally the promise resolves as usual.
app
  .listen({ port: config.port, host })
  .then(() => app.log.info(`Talea API listening on http://${host}:${config.port} (${config.nodeEnv})`))
  .catch((error: unknown) => {
    app.log.error(error);
    process.exit(1);
  });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    app.log.info(`${signal} received, closing`);
    await app.close();
    process.exit(0);
  });
}
