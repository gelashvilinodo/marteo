import { getPgDashboardContext } from "@/lib/auth/pg-dashboard-context";
import { apiAccessDenied } from "@/lib/business/access";
import { marteoShopHidden } from "@/lib/marteoshop/access";
import { ShopPublishError, parsePublishPayload, publishShopProduct } from "@/lib/marteoshop/publish";
import { createPrismaClient } from "@/lib/prisma";

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

/** ახალი პროდუქტის გამოქვეყნება marteoShop-ში. */
export async function POST(request: Request) {
    const denied = await marteoShopHidden() ?? await apiAccessDenied("OWNER", "edit", { feature: "stock" });
    if (denied) return denied;
    if (request.headers.get("origin") !== new URL(request.url).origin) return json({ success: false, message: "მოთხოვნის წყარო დაუშვებელია." }, 403);
    const businessId = (await getPgDashboardContext())?.membership?.businessId;
    if (!businessId) return json({ success: false, message: "ბიზნესი ვერ მოიძებნა." }, 403);

    let body: unknown;
    try { body = await request.json(); } catch { return json({ success: false, message: "მონაცემები არასწორია." }, 400); }

    const prisma = createPrismaClient();
    try {
        const product = await publishShopProduct(prisma, businessId, parsePublishPayload(body, businessId));
        return json({ success: true, id: product.id }, 201);
    } catch (cause: unknown) {
        if (cause instanceof ShopPublishError) return json({ success: false, message: cause.message }, cause.status);
        console.error("marteoShop publish error", cause instanceof Error ? cause.name : "UnknownError");
        return json({ success: false, message: "პროდუქტი ვერ გამოქვეყნდა. სცადეთ ხელახლა." }, 500);
    } finally {
        await prisma.$disconnect();
    }
}
