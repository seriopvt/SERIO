import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// This prevents TypeScript from complaining about the global variable
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function normalizePostgresSslMode(connectionString: string | undefined) {
  if (!connectionString) return connectionString;

  try {
    const url = new URL(connectionString);
    const sslmode = url.searchParams.get("sslmode");

    // Upcoming pg/pg-connection-string behavior changes: these modes become
    // libpq-compatible and weaker. Keep current strict behavior explicitly.
    if (sslmode === "prefer" || sslmode === "require" || sslmode === "verify-ca") {
      url.searchParams.set("sslmode", "verify-full");
      return url.toString();
    }

    return connectionString;
  } catch {
    // If URL parsing fails (unusual but possible), leave it unchanged.
    return connectionString;
  }
}

const createPrismaClient = () => {
  // Prisma 7 (at least this v7.4.2) requires a driver adapter.
  // We're using @prisma/adapter-pg which is now a standard requirement in this setup.
  const adapter = new PrismaPg({
    connectionString: normalizePostgresSslMode(process.env.DATABASE_URL),
  });
  return new PrismaClient({ adapter });
};

// Use the existing client if it exists, otherwise create a new one
export const db = globalForPrisma.prisma ?? createPrismaClient();

// In development, save the client to the global object so it survives hot-reloads
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
