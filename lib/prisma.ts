import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { withConnectionRetry } from "./database/connection-retry";
import { getConnectionString } from "./database/connection-string";


export function createPrismaClient() {
  // კავშირის წამიერი გაწყვეტისას კავშირის აღება და წამკითხველი მოთხოვნები ერთხელ მეორდება (იხ. connection-retry.ts).
  const pool = withConnectionRetry(new Pool({
    connectionString: getConnectionString(),
    max: 1,
  }));
  const adapter = new PrismaPg(pool, { disposeExternalPool: true });

  return new PrismaClient({ adapter });
}
