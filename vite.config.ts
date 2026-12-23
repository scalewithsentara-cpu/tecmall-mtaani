import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { IncomingMessage } from 'node:http';

/**
 * Serves the Vercel functions in api/ (api/<name>.ts at /api/<name>) during `npm run dev`, so they work
 * locally without the Vercel CLI. Server-only env vars (ANTHROPIC_API_KEY, FIREBASE_*) are
 * read from .env.local into process.env for the dev server only. They never reach the browser:
 * only VITE_* variables reach client code.
 */
function devApi(): Plugin {
  return {
    name: 'techmall-dev-api',
    apply: 'serve',
    configureServer(server: ViteDevServer) {
      server.middlewares.use('/api', async (req: IncomingMessage, res, next) => {
        const name = /^\/([a-z0-9-]+)/.exec(req.url ?? '')?.[1];
        if (!name) return next();
        try {
          const mod = await server.ssrLoadModule(`/api/${name}.ts`);
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(chunk as Buffer);
          const url = (req as IncomingMessage & { originalUrl?: string }).originalUrl ?? req.url;
          const request = new Request(`http://localhost${url}`, {
            method: req.method,
            headers: req.headers as Record<string, string>,
            body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
          });
          const handler = mod[req.method ?? 'GET'];
          if (typeof handler !== 'function') {
            res.statusCode = 405;
            res.end();
            return;
          }
          const response: Response = await handler(request);
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (err) {
          next(err);
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const [key, value] of Object.entries(env)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
  return { plugins: [react(), tailwindcss(), devApi()] };
});
