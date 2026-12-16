import "server-only";
import { sql, type Sql } from "@prisma/client-runtime-utils";
import { getStorefront, goodStockSql, type StorefrontCard } from "@/lib/marteoshop/storefront";

type Reader = { $queryRaw<T>(statement: Sql): Promise<T> };

// ერთ რიგში მაქსიმუმ ამდენი პროდუქტი (დანარჩენი „ყველას ნახვა“-ზეა).
const ROW_LIMIT = 12;

/** მაღაზიის „ვიტრინა“: ფონი, ლოგო, სახელი, ხილული პროდუქტების რაოდენობა და ბოლო 3 პროდუქტის მთავარი ფოტო. */
export type ShopWindow = {
    name: string; slug: string; logoUrl: string | null; coverUrl: string | null;
    products: number; photos: string[];
};

export type ShopHomeRows = {
    sale: { items: StorefrontCard[]; total: number };
    fresh: StorefrontCard[];
    liked: StorefrontCard[];
    lowStock: StorefrontCard[];
    shops: ShopWindow[];
    // „ყველა პროდუქტი“: ცოტა პროდუქტი მყიდველის ინტერესებით + ჯამი; სრული სია /shop/all-ზეა.
    all: { items: StorefrontCard[]; total: number };
};

/**
 * მთავარი გვერდის რიგები. ყველა იმავე წესით ითვლის, რასაც ბადე (დაუმალავი და მარაგით). ცარიელ რიგს გვერდი არ ხატავს.
 * „ბოლო ცალები“ იმ პროდუქტებს არ იმეორებს, რომლებიც უკვე ფასდაკლებაშია.
 */
export async function getShopHomeRows(reader: Reader, interests: Record<string, number> = {}): Promise<ShopHomeRows> {
    const base = { category: "", q: "", page: 1, limit: ROW_LIMIT };
    const [sale, fresh, liked, lowStock, shops, all] = await Promise.all([
        getStorefront(reader, { ...base, order: "sale" }),
        getStorefront(reader, { ...base, order: "new" }),
        getStorefront(reader, { ...base, order: "liked", limit: 10 }),
        getStorefront(reader, { ...base, order: "lowStock", limit: ROW_LIMIT * 2 }),
        getShopWindows(reader),
        getStorefront(reader, { ...base, order: "forYou", interests }),
    ]);
    const onSale = new Set(sale.items.map(item => item.id));
    return {
        sale: { items: sale.items, total: sale.total },
        fresh: fresh.items,
        liked: liked.items,
        lowStock: lowStock.items.filter(item => !onSale.has(item.id)).slice(0, ROW_LIMIT),
        shops,
        all: { items: all.items, total: all.total },
    };
}

/** ვიტრინები: მხოლოდ მაღაზიები, რომლებსაც ხილული პროდუქტი აქვს; ჯერ ყველაზე მეტი პროდუქტით. */
async function getShopWindows(reader: Reader): Promise<ShopWindow[]> {
    return reader.$queryRaw<ShopWindow[]>(sql`
        WITH visible AS (
            SELECT DISTINCT sp.id, sp."businessId", sp."publishedAt"
            FROM "ShopProductVariant" v JOIN "ShopProduct" sp ON sp.id = v."shopProductId"
            WHERE sp."hiddenAt" IS NULL AND ${goodStockSql} > 0
        ), shops AS (
            SELECT "businessId", count(*)::int products FROM visible GROUP BY 1 ORDER BY 2 DESC LIMIT 10
        )
        SELECT b.name, b."shopSlug" slug, b."logoUrl", b."shopCoverUrl" "coverUrl", s.products,
            -- ბოლო 3 პროდუქტი, რომელსაც ფოტო აქვს (თითოს მთავარი ფოტო).
            coalesce((SELECT array_agg(x.url ORDER BY x."publishedAt" DESC) FROM (
                SELECT vis."publishedAt", ph.url FROM visible vis
                CROSS JOIN LATERAL (SELECT p.url FROM "ShopProductColor" c
                    JOIN "ShopProductPhoto" p ON p."colorId" = c.id
                    WHERE c."shopProductId" = vis.id ORDER BY c.position, p.position LIMIT 1) ph
                WHERE vis."businessId" = s."businessId"
                ORDER BY vis."publishedAt" DESC LIMIT 3) x), '{}') photos
        FROM shops s JOIN "Business" b ON b.id = s."businessId"
        WHERE b."shopSlug" IS NOT NULL
        ORDER BY s.products DESC, b.name
    `);
}
