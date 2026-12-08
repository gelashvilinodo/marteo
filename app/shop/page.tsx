import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin/authorization";
import StorefrontBrowser, { type StorefrontSearchParams } from "@/components/shop/StorefrontBrowser";

export const dynamic = "force-dynamic";

export default async function MarteoShopLandingPage({ searchParams }: { searchParams: Promise<StorefrontSearchParams> }) {
    // ჯერ მხოლოდ ადმინ პანელიდან იხსნება; სხვებისთვის გვერდი არ არსებობს.
    if (!await getAdminUser()) notFound();

    return <StorefrontBrowser basePath="/shop" searchParams={await searchParams} allHeading="ყველა პროდუქტი"
        hero={<section aria-labelledby="shop-hero" className="py-8 sm:py-10">
            <h1 id="shop-hero" className="text-2xl font-bold sm:text-3xl">ქართული ბიზნესების პროდუქტები ერთ სივრცეში</h1>
            <p className="mt-2 max-w-2xl text-text-secondary">აირჩიეთ კატეგორია ან მოძებნეთ სასურველი პროდუქტი.</p>
        </section>} />;
}
