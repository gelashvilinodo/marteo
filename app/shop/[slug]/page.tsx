import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin/authorization";
import { createPgReader } from "@/lib/database/pg-reader";
import { isShopSlug } from "@/lib/marteoshop/shop-slug";
import { getShopBySlug } from "@/lib/marteoshop/storefront";
import StorefrontBrowser, { type StorefrontSearchParams } from "@/components/shop/StorefrontBrowser";

export const dynamic = "force-dynamic";

/** ერთი მაღაზიის გვერდი marteoShop-ში: /shop/chemi-biznesi. ბიზნესი ამ ბმულს თავის მომხმარებლებს უზიარებს. */
export default async function MarteoShopBusinessPage({ params, searchParams }: {
    params: Promise<{ slug: string }>;
    searchParams: Promise<StorefrontSearchParams>;
}) {
    // ჯერ მხოლოდ ადმინ პანელიდან იხსნება; სხვებისთვის გვერდი არ არსებობს.
    if (!await getAdminUser()) notFound();
    const { slug } = await params;
    if (!isShopSlug(slug)) notFound();

    const reader = createPgReader();
    const shop = await getShopBySlug(reader, slug).finally(() => reader.$disconnect());
    if (!shop) notFound();

    return <StorefrontBrowser basePath={`/shop/${shop.slug}`} searchParams={await searchParams} businessId={shop.id} allHeading="ყველა პროდუქტი"
        hero={<section aria-labelledby="shop-hero" className="flex items-center gap-4 py-8 sm:py-10">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-surface sm:h-20 sm:w-20">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {shop.logoUrl ? <img src={shop.logoUrl} alt="" className="h-full w-full object-contain" />
                    : <span aria-hidden="true" className="text-2xl font-bold text-accent">{Array.from(shop.name)[0]}</span>}
            </span>
            <div className="min-w-0">
                <h1 id="shop-hero" className="break-words text-2xl font-bold sm:text-3xl">{shop.name}</h1>
                <p className="mt-1 text-text-secondary">მაღაზია marteoShop-ში</p>
            </div>
        </section>} />;
}
