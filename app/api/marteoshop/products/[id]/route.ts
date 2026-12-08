import { getPgDashboardContext } from "@/lib/auth/pg-dashboard-context";
import { apiAccessDenied } from "@/lib/business/access";
import { marteoShopHidden } from "@/lib/marteoshop/access";
import { createPrismaClient } from "@/lib/prisma";
import { getShopProductForEdit } from "@/lib/marteoshop/edit";
import { ShopPublishError, parsePublishPayload, updateShopProduct } from "@/lib/marteoshop/publish";

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
type Context = { params: Promise<{ id: string }> };

// denied: წვდომის შემოწმება, რომელსაც ყოველი handler თავად აკეთებს; აქ დანარჩენი (წყარო, ბიზნესი).
async function guard(request: Request, denied: Response | null) {
    if (denied) return { denied };
    if (request.method !== "GET" && request.headers.get("origin") !== new URL(request.url).origin) return { denied: json({ success: false, message: "მოთხოვნის წყარო დაუშვებელია." }, 403) };
    const businessId = (await getPgDashboardContext())?.membership?.businessId;
    if (!businessId) return { denied: json({ success: false, message: "ბიზნესი ვერ მოიძებნა." }, 403) };
    return { businessId };
}

/** რედაქტირების ფანჯრისთვის: შენახული პროდუქტი მარაგის ვარიანტებით. */
export async function GET(request: Request, context: Context) {
    const { denied, businessId } = await guard(request, await marteoShopHidden() ?? await apiAccessDenied("OWNER", "edit", { feature: "stock" }));
    if (denied) return denied;
    const { id } = await context.params;
    const prisma = createPrismaClient();
    try {
        const product = await getShopProductForEdit(prisma, businessId, id);
        if (!product) return json({ success: false, message: "პროდუქტი ვერ მოიძებნა." }, 404);
        return json({ success: true, product });
    } catch (cause: unknown) {
        console.error("marteoShop edit load error", cause instanceof Error ? cause.name : "UnknownError");
        return json({ success: false, message: "პროდუქტი ვერ ჩაიტვირთა. სცადეთ ხელახლა." }, 500);
    } finally {
        await prisma.$disconnect();
    }
}

/** რედაქტირების შენახვა: იგივე მონაცემები და შემოწმება, რაც გამოქვეყნებისას. */
export async function PUT(request: Request, context: Context) {
    const { denied, businessId } = await guard(request, await marteoShopHidden() ?? await apiAccessDenied("OWNER", "edit", { feature: "stock" }));
    if (denied) return denied;
    let body: unknown;
    try { body = await request.json(); } catch { return json({ success: false, message: "მონაცემები არასწორია." }, 400); }
    const { id } = await context.params;
    const prisma = createPrismaClient();
    try {
        await updateShopProduct(prisma, businessId, id, parsePublishPayload(body, businessId));
        return json({ success: true, id });
    } catch (cause: unknown) {
        if (cause instanceof ShopPublishError) return json({ success: false, message: cause.message }, cause.status);
        console.error("marteoShop update error", cause instanceof Error ? cause.name : "UnknownError");
        return json({ success: false, message: "ცვლილებები ვერ შეინახა. სცადეთ ხელახლა." }, 500);
    } finally {
        await prisma.$disconnect();
    }
}

/** მაღაზიიდან დამალვა ან ისევ გამოჩენა: { hidden: boolean }. */
export async function PATCH(request: Request, context: Context) {
    const { denied, businessId } = await guard(request, await marteoShopHidden() ?? await apiAccessDenied("OWNER", "edit", { feature: "stock" }));
    if (denied) return denied;
    let hidden: unknown;
    try { hidden = (await request.json() as { hidden?: unknown }).hidden; } catch { /* ქვემოთ */ }
    if (typeof hidden !== "boolean") return json({ success: false, message: "მონაცემები არასწორია." }, 400);
    const { id } = await context.params;
    const prisma = createPrismaClient();
    try {
        const result = await prisma.shopProduct.updateMany({ where: { id, businessId }, data: { hiddenAt: hidden ? new Date() : null } });
        if (!result.count) return json({ success: false, message: "პროდუქტი ვერ მოიძებნა." }, 404);
        return json({ success: true });
    } catch (cause: unknown) {
        console.error("marteoShop hide error", cause instanceof Error ? cause.name : "UnknownError");
        return json({ success: false, message: "ცვლილება ვერ შეინახა. სცადეთ ხელახლა." }, 500);
    } finally {
        await prisma.$disconnect();
    }
}

/** მაღაზიიდან წაშლა. მარაგი არ იცვლება; ფოტოებს ღამის გასუფთავება შლის. */
export async function DELETE(request: Request, context: Context) {
    const { denied, businessId } = await guard(request, await marteoShopHidden() ?? await apiAccessDenied("OWNER", "edit", { feature: "stock" }));
    if (denied) return denied;
    const { id } = await context.params;
    const prisma = createPrismaClient();
    try {
        const result = await prisma.shopProduct.deleteMany({ where: { id, businessId } });
        if (!result.count) return json({ success: false, message: "პროდუქტი ვერ მოიძებნა." }, 404);
        return json({ success: true });
    } catch (cause: unknown) {
        console.error("marteoShop delete error", cause instanceof Error ? cause.name : "UnknownError");
        return json({ success: false, message: "პროდუქტი ვერ წაიშალა. სცადეთ ხელახლა." }, 500);
    } finally {
        await prisma.$disconnect();
    }
}
