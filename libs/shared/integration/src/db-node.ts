/**
 * Prisma client for plain Node.js environments (e.g. Netlify scheduled functions).
 *
 * Identical to db.ts but without the `server-only` guard, which throws in
 * non-Next.js runtimes. Import this alias from serverless/scheduled functions;
 * use @rocket-house-productions/integration/db everywhere else.
 *
 * PrismaPg pulls in `pg` -> `pg-cloudflare`, which uses `import.meta.url` and
 * breaks under Netlify's esbuild CJS function bundling (fileURLToPath error).
 * netlify.toml marks those packages as external_node_modules so esbuild leaves
 * them as plain require() calls instead of bundling/transforming them.
 */

import { PrismaClient } from '@rocket-house-productions/prisma-client';
import { withAccelerate } from '@prisma/extension-accelerate';
import { PrismaPg } from '@prisma/adapter-pg';

const createPrismaClient = () => {
  const url = process.env.DATABASE_URL;

  if (!url) {
    throw new Error('DATABASE_URL is not defined');
  }

  const log = process.env.NODE_ENV === 'development' ? (['query', 'error', 'warn'] as const) : (['error'] as const);

  if (url.startsWith('prisma://') || url.startsWith('prisma+postgres://')) {
    return new PrismaClient({
      accelerateUrl: url,
      log: [...log],
    }).$extends(withAccelerate());
  }

  // Supabase's pooler/direct endpoints present a cert chain Node doesn't trust by default.
  const adapter = new PrismaPg({
    connectionString: url,
    ssl: { rejectUnauthorized: false },
  });

  return new PrismaClient({
    adapter,
    log: [...log],
  }).$extends(withAccelerate());
};

type DatabaseClient = ReturnType<typeof createPrismaClient>;

const globalForPrisma = globalThis as unknown as {
  prismaGlobal?: DatabaseClient;
};

export const db = globalForPrisma.prismaGlobal ?? createPrismaClient();

globalForPrisma.prismaGlobal = db;

export default db;
