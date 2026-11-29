import "server-only";
import type { createPrismaClient } from "@/lib/prisma";
import type { InvoiceType } from "./invoice-type";

type Db = Pick<ReturnType<typeof createPrismaClient>, "$executeRaw">;

// შეკვეთის ინვოისის ტიპი იკეტება პირველ ბეჭდვაზე, PDF-ზე ან დაბეჭდილად მონიშვნაზე.
// უკვე ჩაკეტილს აღარ ვცვლით. type არის ის, რაც ბიზნესმა რეალურად დაბეჭდა;
// მის გარეშე ბიზნესის მიმდინარე პარამეტრი იწერება.
export async function lockInvoiceTypes(
    db: Db,
    businessId: string,
    items: { id: string; type?: InvoiceType | null }[],
) {
    if (!items.length) return;
    const ids = items.map(item => item.id);
    const types = items.map(item => item.type ?? null);
    await db.$executeRaw`
        UPDATE "Order" o
        SET "invoiceType" = COALESCE(chosen.type, b."invoiceType")
        FROM unnest(${ids}::text[], ${types}::text[]) AS chosen(id, type),
            "Business" b
        WHERE o."id" = chosen.id
            AND o."businessId" = ${businessId}
            AND b."id" = o."businessId"
            AND o."invoiceType" IS NULL
            AND o."deletedAt" IS NULL
    `;
}
