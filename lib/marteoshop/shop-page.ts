import "server-only";
import { cache } from "react";
import { createPgReader } from "@/lib/database/pg-reader";
import { getShopBySlug, getShopOverview } from "@/lib/marteoshop/storefront";
import { getShopPublicInfo } from "@/lib/marteoshop/shop-info";

/**
 * მაღაზიის გვერდის მონაცემები (/shop/<slug>): მაღაზია, მისი მიმოხილვა და საჯარო ინფორმაცია. layout-იც (ქავერი, ზოლი,
 * კატეგორიები, ინფორმაცია) და გვერდიც (პროდუქტები) ამას იძახებს; cache-ის გამო ერთ მოთხოვნაში ბაზას ერთხელ ეკითხება.
 */
export const loadShopPage = cache(async (slug: string) => {
    const reader = createPgReader();
    try {
        const shop = await getShopBySlug(reader, slug);
        if (!shop) return null;
        const [overview, info] = await Promise.all([getShopOverview(reader, shop.id), getShopPublicInfo(reader, shop.id)]);
        return { shop, overview, info };
    } finally {
        await reader.$disconnect();
    }
});
