import { getPgDashboardContext } from "@/lib/auth/pg-dashboard-context";
import { apiAccessDenied } from "@/lib/business/access";
import { marteoShopHidden } from "@/lib/marteoshop/access";
import { ShopPublishError, photo } from "@/lib/marteoshop/publish";
import { createPrismaClient } from "@/lib/prisma";

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

// მაღაზიის გვერდის ქავერი: ფოტო ჯერ /api/marteoshop/photos-ით იტვირთება, აქ მხოლოდ ბიზნესზე ებმება ან იშლება (url: null).
// ძველ ფოტოს ღამის გასუფთავება შლის, როცა აღარსად არის მიბმული.
export async function PUT(request: Request) {
    const denied = await marteoShopHidden() ?? await apiAccessDenied("OWNER", "edit", { feature: "stock" });
    if (denied) return denied;
    if (request.headers.get("origin") !== new URL(request.url).origin) return json({ success: false, message: "მოთხოვნის წყარო დაუშვებელია." }, 403);
    const businessId = (await getPgDashboardContext())?.membership?.businessId;
    if (!businessId) return json({ success: false, message: "ბიზნესი ვერ მოიძებნა." }, 403);

    const body = await request.json().catch(() => null) as { url?: unknown } | null;
    if (!body || !("url" in body)) return json({ success: false, message: "მონაცემები არასწორია." }, 422);
    let url: string | null = null;
    try {
        if (body.url !== null) url = photo(body.url, businessId);
    } catch (cause: unknown) {
        if (cause instanceof ShopPublishError) return json({ success: false, message: cause.message }, 422);
        throw cause;
    }

    const prisma = createPrismaClient();
    try {
        await prisma.business.update({ where: { id: businessId }, data: { shopCoverUrl: url }, select: { id: true } });
        return json({ success: true, url });
    } catch (cause: unknown) {
        console.error("marteoShop cover save error", cause instanceof Error ? cause.name : "UnknownError");
        return json({ success: false, message: "ქავერი ვერ შეინახა. სცადეთ ხელახლა." }, 500);
    } finally {
        await prisma.$disconnect();
    }
}
