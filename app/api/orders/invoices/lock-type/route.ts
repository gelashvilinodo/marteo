import { apiAccessDenied } from "@/lib/business/access";
import { getCurrentUser } from "@/lib/auth/session";
import { createPrismaClient } from "@/lib/prisma";
import { findActiveMembership } from "@/lib/auth/active-business";
import { isInvoiceType, type InvoiceType } from "@/lib/orders/invoice-type";
import { lockInvoiceTypes } from "@/lib/orders/lock-invoice-type";

// ბეჭდვის ფანჯრის გახსნისას ან PDF-ის გადმოწერისას ინვოისის ტიპი შეკვეთაზე იკეტება,
// რომ პარამეტრის მოგვიანებით შეცვლამ უკვე გაცემული ინვოისის QR გვერდი არ შეცვალოს.
const MAX_ITEMS = 100;

function json(data: unknown, status = 200) {
    return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

function parseItems(data: unknown): { id: string; type: InvoiceType }[] | null {
    const items = data && typeof data === "object" && "items" in data ? data.items : undefined;
    if (!Array.isArray(items) || items.length < 1 || items.length > MAX_ITEMS) return null;
    const result = new Map<string, InvoiceType>();
    for (const item of items) {
        if (!item || typeof item !== "object") return null;
        const { id, type } = item as { id?: unknown; type?: unknown };
        if (typeof id !== "string" || !id.trim() || id.length > 200 || !isInvoiceType(type)) return null;
        if (!result.has(id)) result.set(id, type);
    }
    return [...result].map(([id, type]) => ({ id, type }));
}

export async function POST(request: Request) {
    const accessDenied = await apiAccessDenied("ORDERS", "view", { allowLocked: true }); if (accessDenied) return accessDenied;
    let prisma: ReturnType<typeof createPrismaClient> | undefined;
    try {
        if (request.headers.get("origin") !== new URL(request.url).origin) {
            return json({ success: false, message: "მოთხოვნის წყარო დაუშვებელია." }, 403);
        }
        const user = await getCurrentUser();
        if (!user) return json({ success: false, message: "გაიარეთ ავტორიზაცია." }, 401);
        const items = parseItems(await request.json().catch(() => null));
        if (!items) return json({ success: false, message: "მონაცემების ფორმატი არასწორია." }, 422);

        prisma = createPrismaClient();
        const membership = await findActiveMembership(prisma, user.id);
        if (!membership) return json({ success: false, message: "ბიზნესი ვერ მოიძებნა." }, 403);

        await lockInvoiceTypes(prisma, membership.businessId, items);
        return json({ success: true });
    } catch (cause: unknown) {
        console.error("Invoice type lock failed", cause instanceof Error ? cause.name : "UnknownError");
        return json({ success: false, message: "ინვოისის ტიპი ვერ შეინახა." }, 500);
    } finally { if (prisma) await prisma.$disconnect(); }
}
