import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin/authorization";
import { createPgReader } from "@/lib/database/pg-reader";
import { getStorefrontTotals } from "@/lib/marteoshop/storefront";
import ShopInfoLine from "@/components/shop/ShopInfoLine";
import StorefrontBrowser, { type StorefrontSearchParams } from "@/components/shop/StorefrontBrowser";

export const dynamic = "force-dynamic";

export default async function MarteoShopLandingPage({ searchParams }: { searchParams: Promise<StorefrontSearchParams> }) {
    // ჯერ მხოლოდ ადმინ პანელიდან იხსნება; სხვებისთვის გვერდი არ არსებობს.
    if (!await getAdminUser()) notFound();

    const reader = createPgReader();
    const totals = await getStorefrontTotals(reader).finally(() => reader.$disconnect());

    // ლაიმისფერი ზოლი ჯერ მხოლოდ მთავარ გვერდზეა (სხვა გვერდებზე მას თავისი შიგთავსი ექნება).
    return <>
        <ShopInfoLine shops={totals.shops} products={totals.products} />
        <StorefrontBrowser basePath="/shop" searchParams={await searchParams} allHeading="ყველა პროდუქტი" />
    </>;
}
