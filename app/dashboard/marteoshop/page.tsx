import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPgDashboardContext } from "@/lib/auth/pg-dashboard-context";
import { requirePageAccess } from "@/lib/business/access";
import { hasBusinessFeature } from "@/lib/business/business-mode";
import { createPgReader } from "@/lib/database/pg-reader";
import { canSeeMarteoShop } from "@/lib/marteoshop/access";
import { getShopProductList } from "@/lib/marteoshop/list";
import { ensureShopSlug, shopPageUrl } from "@/lib/marteoshop/shop-slug";
import { createPrismaClient } from "@/lib/prisma";
import MarteoShopView from "@/components/dashboard/marteoshop/MarteoShopView";

// სათაური მხოლოდ საცდელ ანგარიშს: სხვებისთვის (გამოსულისთვისაც) „marteoShop“ პასუხში არსად უნდა ეწეროს.
export async function generateMetadata(): Promise<Metadata> {
    return canSeeMarteoShop((await getPgDashboardContext())?.user.email) ? { title: "marteoShop - MARTEO" } : {};
}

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
    // მაღაზიის მისამართი პირველად აქ იქმნება (ბიზნესის სახელიდან) და შემდეგ აღარ იცვლება.
    const prisma = createPrismaClient();
    const [slug, business] = await Promise.all([
        ensureShopSlug(prisma, membership.businessId),
        prisma.business.findUnique({ where: { id: membership.businessId }, select: { shopCoverUrl: true } }),
    ]).finally(() => prisma.$disconnect());

    return <MarteoShopView allowMaterials={hasBusinessFeature(membership.business.mode, "manufacturing")} list={list} q={q} shopUrl={slug ? shopPageUrl(slug) : null}
        cover={{ url: business?.shopCoverUrl ?? null, name: membership.business.name, logoUrl: membership.business.logoUrl }} />;
}
