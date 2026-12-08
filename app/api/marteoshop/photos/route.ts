import { getPgDashboardContext } from "@/lib/auth/pg-dashboard-context";
import { apiAccessDenied } from "@/lib/business/access";
import { marteoShopHidden } from "@/lib/marteoshop/access";
import { ProductImageError, uploadProductImage } from "@/lib/purchases/product-images";

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

// ფოტო ჯერ მხოლოდ საცავში ინახება; მაღაზიის პროდუქტზე გამოქვეყნებისას მიება.
// გამოუქვეყნებელ ფოტოს ღამის გასუფთავება 7 დღეში შლის (lib/storage/sweep-unused-images.mjs).
export async function POST(request: Request) {
    const denied = await marteoShopHidden() ?? await apiAccessDenied("OWNER", "edit", { feature: "stock" });
    if (denied) return denied;
    if (request.headers.get("origin") !== new URL(request.url).origin) return json({ success: false, message: "მოთხოვნის წყარო დაუშვებელია." }, 403);
    const businessId = (await getPgDashboardContext())?.membership?.businessId;
    if (!businessId) return json({ success: false, message: "ბიზნესი ვერ მოიძებნა." }, 403);

    try {
        const form = await request.formData();
        const file = form.get("file");
        if (!(file instanceof File) || !file.size) return json({ success: false, message: "აირჩიეთ ფოტო." }, 422);
        const thumbnail = form.get("thumbnail");
        if (thumbnail !== null && !(thumbnail instanceof File)) return json({ success: false, message: "მცირე ფოტოს მონაცემები არასწორია." }, 422);
        const uploaded = await uploadProductImage(businessId, file, thumbnail);
        return json({ success: true, url: uploaded.url }, 201);
    } catch (cause: unknown) {
        if (cause instanceof ProductImageError) return json({ success: false, message: cause.message }, 422);
        console.error("marteoShop photo upload error", cause instanceof Error ? cause.name : "UnknownError");
        return json({ success: false, message: "ფოტო ვერ აიტვირთა. სცადეთ ხელახლა." }, 500);
    }
}
