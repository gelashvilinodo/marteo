import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin/authorization";
import StorefrontBrowser, { type StorefrontSearchParams } from "@/components/shop/StorefrontBrowser";

export const dynamic = "force-dynamic";

/**
 * ყველა მაღაზიის ყველა პროდუქტი (მთავარი გვერდის „ყველა პროდუქტი“ რიგიდან).
 * გვერდები არ აქვს: უსასრულოდ სქროლავს, შემდეგი პროდუქტები ბოლოსთან მიახლოებისას იტვირთება (ShopInfiniteGrid).
 */
export default async function MarteoShopAllProductsPage({ searchParams }: { searchParams: Promise<StorefrontSearchParams> }) {
    if (!await getAdminUser()) notFound();
    return <StorefrontBrowser basePath="/shop/all" searchParams={await searchParams} allHeading="ყველა პროდუქტი" infinite />;
}
