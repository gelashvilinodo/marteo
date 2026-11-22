import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { withConnectionRetry } from "./database/connection-retry";
import { getConnectionString } from "./database/connection-string";


export function createPrismaClient() {
  // კავშირის წამიერი გაწყვეტისას კავშირის აღება და წამკითხველი მოთხოვნები ერთხელ მეორდება (იხ. connection-retry.ts).
  // დროის ლიმიტები: გაწყვეტილ კავშირზე მოთხოვნა სამუდამოდ აღარ ელოდება (Cloudflare მაშინ მოთხოვნას
  // "hung"-ად აუქმებს და მომხმარებელი შეცდომის გვერდს ხედავს). statement_timeout ბაზაზე 120 წამია,
  // ამიტომ 60 წამი ჩვეულებრივ მოთხოვნებს არ ეხება.
  const pool = withConnectionRetry(new Pool({
    connectionString: getConnectionString(),
    max: 1,
    connectionTimeoutMillis: 10000,
    query_timeout: 60000,
  }));
  // უმოქმედო კავშირის გაწყვეტა სხვაგვარად unhandledRejection-ს იწვევს.
  pool.on("error", () => console.error("Database pool connection error"));
  const adapter = new PrismaPg(pool, { disposeExternalPool: true });

  return new PrismaClient({ adapter });
}
