// Import Prisma Client - using local installation
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Aiven's Postgres plan caps max_connections low. Prisma's default pool size is
// (physical CPU cores × 2 + 1), which can open more connections than the
// database allows and fail queries with "too many clients already". This app
// runs as serverless functions where every warm instance holds its own pool,
// so cap it at 1 connection per instance and let queries wait for a free
// connection instead of erroring. Skip if the URL already sets connection_limit.
function withPoolLimit(url: string | undefined): string | undefined {
  if (!url) return url;
  if (/connection_limit=/i.test(url)) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}connection_limit=1&pool_timeout=30`;
}

function createClient(): PrismaClient {
  const dbUrl = withPoolLimit(process.env.DATABASE_URL);
  return dbUrl
    ? new PrismaClient({ datasources: { db: { url: dbUrl } } })
    : new PrismaClient();
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;