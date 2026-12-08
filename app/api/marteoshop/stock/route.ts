import { getPgDashboardContext } from "@/lib/auth/pg-dashboard-context";
import { hasBusinessFeature } from "@/lib/business/business-mode";
import { createPgReader } from "@/lib/database/pg-reader";
import { apiAccessDenied } from "@/lib/business/access";
import { marteoShopHidden } from "@/lib/marteoshop/access";
import { getShopStockPage } from "@/lib/marteoshop/stock-picker";
import { isStockId } from "@/lib/marteoshop/draft";

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET(request: Request) {
    const denied = await marteoShopHidden() ?? await apiAccessDenied("OWNER", "edit", { feature: "stock" });
    if (denied) return denied;
    const context = await getPgDashboardContext();
    const membership = context?.membership;
    if (!membership) return json({ success: false, message: "ბიზნესი ვერ მოიძებნა." }, 403);

    const url = new URL(request.url);
    const kind = url.searchParams.get("kind") === "materials" ? "materials" : "products";
    if (kind === "materials" && !hasBusinessFeature(membership.business.mode, "manufacturing")) {
        return json({ success: false, message: "მასალები მხოლოდ წარმოების ბიზნესს აქვს." }, 403);
    }
    const rawPage = Number(url.searchParams.get("page") ?? "1");
    const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 1_000_000) : 1;

    const reader = createPgReader();
    try {
        const result = await getShopStockPage(reader, membership.businessId, {
            kind,
            page,
            q: (url.searchParams.get("q") ?? "").trim(),
            preferName: url.searchParams.get("prefer") ?? "",
            excludeIds: url.searchParams.getAll("exclude").filter(isStockId),
            editingId: isStockId(url.searchParams.get("editing")) ? url.searchParams.get("editing") as string : "",
        });
        return json({ success: true, ...result });
    } catch (error: unknown) {
        console.error("marteoShop stock lookup error", error instanceof Error ? error.name : "UnknownError");
        return json({ success: false, message: "მარაგის ჩატვირთვა ვერ მოხერხდა." }, 500);
    } finally {
        await reader.$disconnect();
    }
}
