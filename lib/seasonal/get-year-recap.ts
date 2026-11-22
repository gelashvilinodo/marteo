import "server-only";

import { createPgReader } from "@/lib/database/pg-reader";
import { newYearStart } from "./new-year";

export type YearRecap = {
    year: number;
    orders: number;
    newCustomers: number;
    // საუკეთესო თვე შეკვეთების რაოდენობით, 1-12; null, თუ შეკვეთა არ ყოფილა.
    bestMonth: number | null;
};

// წლის შეჯამება საახალწლო ბარათისთვის: შეკვეთები, ახალი მომხმარებლები და საუკეთესო თვე,
// თბილისის დროით მთელ კალენდარულ წელზე.
export async function getYearRecap(businessId: string, year: number): Promise<YearRecap> {
    const start = new Date(newYearStart(year));
    const end = new Date(newYearStart(year + 1));
    const reader = createPgReader();

    try {
        const [row] = await reader.$queryRaw<{ orders: string; customers: string; bestMonth: number | null }[]>`
            WITH yearly AS (
                SELECT o."createdAt"
                FROM "Order" o
                WHERE o."businessId" = ${businessId}
                    AND o."deletedAt" IS NULL
                    AND o."createdAt" >= ${start}
                    AND o."createdAt" < ${end}
            )
            SELECT
                (SELECT COUNT(*) FROM yearly)::text AS orders,
                (
                    SELECT COUNT(*)
                    FROM "Customer" c
                    WHERE c."businessId" = ${businessId}
                        AND c."deletedAt" IS NULL
                        AND c."createdAt" >= ${start}
                        AND c."createdAt" < ${end}
                )::text AS customers,
                (
                    SELECT EXTRACT(MONTH FROM y."createdAt" + INTERVAL '4 hours')::int
                    FROM yearly y
                    GROUP BY 1
                    ORDER BY COUNT(*) DESC, 1 DESC
                    LIMIT 1
                ) AS "bestMonth"
        `;

        return {
            year,
            orders: Number(row?.orders ?? 0),
            newCustomers: Number(row?.customers ?? 0),
            bestMonth: row?.bestMonth ?? null,
        };
    } finally {
        await reader.$disconnect();
    }
}
