import "server-only";
import { cache } from "react";
import { createPgReader } from "@/lib/database/pg-reader";
import { getShopBySlug, getShopOverview } from "@/lib/marteoshop/storefront";

/**
 * მაღაზიის გვერდის მონაცემები (/shop/<slug>): მაღაზია და მისი მიმოხილვა. layout-იც (ქავერი, ზოლი, კატეგორიები)
 * და გვერდიც (პროდუქტები) ამას იძახებს; cache-ის გამო ერთ მოთხოვნაში ბაზას ერთხელ ეკითხება.
 */
export const loadShopPage = cache(async (slug: string) => {
    const reader = createPgReader();
    try {
        const shop = await getShopBySlug(reader, slug);
        return shop ? { shop, overview: await getShopOverview(reader, shop.id) } : null;
    } finally {
        await reader.$disconnect();
    }
});
