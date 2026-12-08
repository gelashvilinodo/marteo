import { notFound } from "next/navigation";
import { getPgDashboardContext } from "@/lib/auth/pg-dashboard-context";
import { requirePageAccess } from "@/lib/business/access";
import { hasBusinessFeature } from "@/lib/business/business-mode";
import { createPgReader } from "@/lib/database/pg-reader";
import { canSeeMarteoShop } from "@/lib/marteoshop/access";
import { getShopProductList } from "@/lib/marteoshop/list";
import MarteoShopView from "@/components/dashboard/marteoshop/MarteoShopView";

export const metadata = { title: "marteoShop - MARTEO" };

export default async function MarteoShopDashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const context = await getPgDashboardContext();
    // სხვა ანგარიშისთვის გვერდი არ არსებობს.
    if (!canSeeMarteoShop(context?.user.email)) notFound();
    // ჯერ მხოლოდ მფლობელი; მარაგის ფუნქცია Start-ის გარდა ყველა გეგმას აქვს (საცდელსაც).
    await requirePageAccess("OWNER", "view", { feature: "stock" });
    const membership = context?.membership;
    if (!membership) notFound();

    const params = await searchParams;
    const q = typeof params.q === "string" ? params.q.trim().slice(0, 150) : "";
    const rawPage = Number(typeof params.page === "string" ? params.page : "1");
    const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 100_000) : 1;

    const reader = createPgReader();
    const list = await getShopProductList(reader, membership.businessId, q, page).finally(() => reader.$disconnect());

    return <MarteoShopView allowMaterials={hasBusinessFeature(membership.business.mode, "manufacturing")} list={list} q={q} />;
}
