import "server-only";
import { cookies } from "next/headers";
import { sql, type Sql } from "@prisma/client-runtime-utils";
import { isShopCategory } from "@/lib/marteoshop/categories";
import { getShopCustomer } from "@/lib/marteoshop/customer-auth";
import { SHOP_SEEN_COOKIE, parseShopSeen } from "@/lib/marteoshop/seen";

type Reader = { $queryRaw<T>(statement: Sql): Promise<T> };

// რამდენს „იწონის“ ერთი პროდუქტი კატეგორიისთვის: კალათა > შენახული > ნანახი. ნაყიდი აქ დაემატება, როცა ყიდვა იქნება.
const CART_WEIGHT = 5;
const FAVORITE_WEIGHT = 3;
const VIEW_WEIGHT = 1;
// ჯგუფი (მაგ. „ტანსაცმელი“) თავისი ქვეკატეგორიების წონის ამ ნაწილს იღებს — მსგავსიც ამოვა, არა მხოლოდ ზუსტად იგივე.
const GROUP_SHARE = 0.4;

/**
 * მყიდველის ინტერესები „ყველა პროდუქტის“ დალაგებისთვის: ქვეკატეგორია / ჯგუფი → წონა.
 * შესულს — კალათა და შენახულები ბაზიდან; ყველას — ნანახი კატეგორიები ქუქიდან (ShopViewTracker).
 * ცარიელი ობიექტი — არაფერი ვიცით, დალაგება უბრალოდ არეულია.
 */
export async function getShopInterests(reader: Reader): Promise<Record<string, number>> {
    const [customer, jar] = await Promise.all([getShopCustomer(), cookies()]);
    const subs = new Map<string, number>();
    const add = (category: string, weight: number) => {
        if (isShopCategory(category)) subs.set(category, (subs.get(category) ?? 0) + weight);
    };

    for (const [category, count] of parseShopSeen(jar.get(SHOP_SEEN_COOKIE)?.value)) add(category, count * VIEW_WEIGHT);

    if (customer) {
        const rows = await reader.$queryRaw<{ category: string; weight: number }[]>(sql`
            -- კალათაში ერთი პროდუქტის რამდენიმე ფერი / ზომა ერთხელ ითვლება.
            SELECT sp.category, ${CART_WEIGHT}::int weight FROM "ShopProduct" sp
                WHERE sp.id IN (SELECT v."shopProductId" FROM "ShopCartItem" ci
                    JOIN "ShopProductVariant" v ON v.id = ci."variantId" WHERE ci."customerId" = ${customer.id})
            UNION ALL
            SELECT sp.category, ${FAVORITE_WEIGHT}::int FROM "ShopFavorite" f
                JOIN "ShopProduct" sp ON sp.id = f."shopProductId"
                WHERE f."customerId" = ${customer.id}
        `);
        for (const row of rows) add(row.category, row.weight);
    }

    const weights: Record<string, number> = {};
    for (const [category, weight] of subs) {
        weights[category] = (weights[category] ?? 0) + weight;
        const group = category.split("/")[0];
        weights[group] = (weights[group] ?? 0) + weight * GROUP_SHARE;
    }
    return weights;
}
