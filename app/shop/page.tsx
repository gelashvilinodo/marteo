import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin/authorization";
import { createPgReader } from "@/lib/database/pg-reader";
import { getShopDirectory, getShopHeroData, getStorefrontTotals } from "@/lib/marteoshop/storefront";
import { getShopNewYearSeason } from "@/lib/seasonal/new-year";
import ShopInfoLine from "@/components/shop/ShopInfoLine";
import ShopHeroCarousel from "@/components/shop/ShopHeroCarousel";
import ShopDirectory from "@/components/shop/ShopDirectory";
import ShopHomeRows from "@/components/shop/home/ShopHomeRows";
import StorefrontBrowser, { type StorefrontSearchParams } from "@/components/shop/StorefrontBrowser";

export const dynamic = "force-dynamic";

export default async function MarteoShopLandingPage({ searchParams }: { searchParams: Promise<StorefrontSearchParams> }) {
    // ჯერ მხოლოდ ადმინ პანელიდან იხსნება; სხვებისთვის გვერდი არ არსებობს.
    if (!await getAdminUser()) notFound();

    const params = await searchParams;
    // ?view=shops → ყველა მაღაზია ანბანით (პროდუქტების ბადის ნაცვლად).
    const shopsView = params.view === "shops";

    const reader = createPgReader();
    const [totals, hero, season, directory] = await Promise.all([
        getStorefrontTotals(reader), getShopHeroData(reader), currentNewYear(),
        shopsView ? getShopDirectory(reader) : null,
    ]).finally(() => reader.$disconnect());

    // ლაიმისფერი ზოლი ჯერ მხოლოდ მთავარ გვერდზეა (სხვა გვერდებზე მას თავისი შიგთავსი ექნება).
    return <>
        <ShopInfoLine shops={totals.shops} products={totals.products} />
        {/* ჰერო-კარუსელი: ლაიმისფერი ზოლის ქვემოთ, კატეგორიების მოძრავი ზოლის ზემოთ. */}
        <ShopHeroCarousel shops={totals.shops} products={totals.products} sale={hero.sale} shopLogos={hero.shops}
            newYear={season} />
        {directory
            ? <ShopDirectory shops={directory} />
            : <StorefrontBrowser basePath="/shop" searchParams={params} allHeading="ყველა პროდუქტი"
                intro={<ShopHomeRows />} />}
    </>;
}

/** საახალწლო სლაიდის მონაცემები (თარიღით) + სერვერის ახლანდელი დრო უკუთვლის პირველი რენდერისთვის. */
async function currentNewYear() {
    const now = new Date();
    const season = getShopNewYearSeason(now);
    return season ? { ...season, serverNow: now.getTime() } : null;
}
