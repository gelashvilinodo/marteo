import { getPgDashboardContext } from "@/lib/auth/pg-dashboard-context";
import { apiAccessDenied } from "@/lib/business/access";
import { marteoShopHidden } from "@/lib/marteoshop/access";
import { parseShopProfile, shopProfileToData, validateShopProfile } from "@/lib/marteoshop/profile";
import { parseShopDelivery, shopDeliveryToData, validateShopDelivery } from "@/lib/marteoshop/delivery";
import { createPrismaClient } from "@/lib/prisma";

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

// მაღაზიის პროფილის შენახვა: ყველა ველი ერთად (ცარიელი = წაშლა), მიწოდების ფასებიც (body.delivery).
export async function PUT(request: Request) {
    const denied = await marteoShopHidden() ?? await apiAccessDenied("OWNER", "edit", { feature: "stock" });
    if (denied) return denied;
    if (request.headers.get("origin") !== new URL(request.url).origin) return json({ success: false, message: "მოთხოვნის წყარო დაუშვებელია." }, 403);
    const businessId = (await getPgDashboardContext())?.membership?.businessId;
    if (!businessId) return json({ success: false, message: "ბიზნესი ვერ მოიძებნა." }, 403);

    const body = await request.json().catch(() => null) as { delivery?: unknown } | null;
    const profile = parseShopProfile(body);
    const delivery = parseShopDelivery(body?.delivery);
    if (!profile || !delivery) return json({ success: false, message: "მონაცემები არასწორია." }, 422);
    const errors = validateShopProfile(profile);
    const deliveryErrors = validateShopDelivery(delivery);
    if (Object.keys(errors).length || Object.keys(deliveryErrors).length) {
        return json({ success: false, message: "შეასწორეთ წითლად მონიშნული ველები.", errors, deliveryErrors }, 422);
    }
    const deliveryData = shopDeliveryToData(delivery);

    const prisma = createPrismaClient();
    try {
        // მიწოდების ფასები მთლიანად იცვლება: ძველი იშლება, შევსებული ადგილები თავიდან იწერება (ერთ ტრანზაქციაში).
        await prisma.$transaction([
            prisma.business.update({ where: { id: businessId }, data: { ...shopProfileToData(profile), shopFreeDeliveryFrom: deliveryData.freeFrom }, select: { id: true } }),
            prisma.shopDeliveryRate.deleteMany({ where: { businessId } }),
            prisma.shopDeliveryRate.createMany({ data: deliveryData.rates.map(rate => ({ businessId, zone: rate.zone, price: rate.price })) }),
        ]);
        return json({ success: true });
    } catch (cause: unknown) {
        console.error("marteoShop profile save error", cause instanceof Error ? cause.name : "UnknownError");
        return json({ success: false, message: "პროფილი ვერ შეინახა. სცადეთ ხელახლა." }, 500);
    } finally {
        await prisma.$disconnect();
    }
}
