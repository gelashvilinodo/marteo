import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin/authorization";
import { loadShopPage } from "@/lib/marteoshop/shop-page";
import StorefrontBrowser, { type StorefrontSearchParams } from "@/components/shop/StorefrontBrowser";
import ShopProductsSkeleton from "@/components/shop/ShopProductsSkeleton";

export const dynamic = "force-dynamic";

/**
 * ერთი მაღაზიის გვერდი marteoShop-ში: /shop/chemi-biznesi. ბიზნესი ამ ბმულს თავის მომხმარებლებს უზიარებს.
 * აქ მხოლოდ პროდუქტებია; ქავერი, ზოლი და კატეგორიები layout.tsx-შია (ShopShell).
 * კატეგორიის / ძებნის / გვერდის შეცვლისას მისამართის მხოლოდ ?-ის შემდეგი ნაწილი იცვლება და Next.js loading.tsx-ს
 * აღარ აჩვენებს, ამიტომ პროდუქტები საკუთარ Suspense-შია: key ახალია → მაშინვე ჩონჩხი, მერე პროდუქტები.
 */
export default async function MarteoShopBusinessPage({ params, searchParams }: {
    params: Promise<{ slug: string }>;
    searchParams: Promise<StorefrontSearchParams>;
}) {
    const [{ slug }, query] = await Promise.all([params, searchParams]);
    return <Suspense key={JSON.stringify(query)} fallback={<ShopProductsSkeleton />}>
        <ShopProducts slug={slug} searchParams={query} />
    </Suspense>;
}

async function ShopProducts({ slug, searchParams }: { slug: string; searchParams: StorefrontSearchParams }) {
    // ჯერ მხოლოდ ადმინ პანელიდან იხსნება; სხვებისთვის გვერდი არ არსებობს.
    if (!await getAdminUser()) notFound();
    const loaded = await loadShopPage(slug);
    if (!loaded) notFound();
    return <StorefrontBrowser basePath={`/shop/${loaded.shop.slug}`} searchParams={searchParams} businessId={loaded.shop.id} allHeading="ყველა პროდუქტი" chips={false} />;
}
