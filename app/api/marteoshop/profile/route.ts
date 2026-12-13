import { getPgDashboardContext } from "@/lib/auth/pg-dashboard-context";
import { apiAccessDenied } from "@/lib/business/access";
import { marteoShopHidden } from "@/lib/marteoshop/access";
import { parseShopProfile, shopProfileToData, validateShopProfile } from "@/lib/marteoshop/profile";
import { createPrismaClient } from "@/lib/prisma";

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

// მაღაზიის პროფილის შენახვა: ყველა ველი ერთად (ცარიელი = წაშლა).
export async function PUT(request: Request) {
    const denied = await marteoShopHidden() ?? await apiAccessDenied("OWNER", "edit", { feature: "stock" });
    if (denied) return denied;
    if (request.headers.get("origin") !== new URL(request.url).origin) return json({ success: false, message: "მოთხოვნის წყარო დაუშვებელია." }, 403);
    const businessId = (await getPgDashboardContext())?.membership?.businessId;
    if (!businessId) return json({ success: false, message: "ბიზნესი ვერ მოიძებნა." }, 403);

    const profile = parseShopProfile(await request.json().catch(() => null));
    if (!profile) return json({ success: false, message: "მონაცემები არასწორია." }, 422);
    const errors = validateShopProfile(profile);
    if (Object.keys(errors).length) return json({ success: false, message: "შეასწორეთ წითლად მონიშნული ველები.", errors }, 422);

    const prisma = createPrismaClient();
    try {
        await prisma.business.update({ where: { id: businessId }, data: shopProfileToData(profile), select: { id: true } });
        return json({ success: true });
    } catch (cause: unknown) {
        console.error("marteoShop profile save error", cause instanceof Error ? cause.name : "UnknownError");
        return json({ success: false, message: "პროფილი ვერ შეინახა. სცადეთ ხელახლა." }, 500);
    } finally {
        await prisma.$disconnect();
    }
}
