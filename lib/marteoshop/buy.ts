import "server-only";
import { sql, Decimal, type Sql } from "@prisma/client-runtime-utils";
import { goodStockSql } from "@/lib/marteoshop/storefront";
import { getShopCartShops, MAX_CART_QUANTITY, type ShopCartShop } from "@/lib/marteoshop/bag";

type Reader = { $queryRaw<T>(statement: Sql): Promise<T> };

/** ყიდვის გვერდის ერთი ხაზი: მხოლოდ ის, რაც პატარა ქარდს სჭირდება. ფასი და მარაგი ახლანდელია. */
export type ShopBuyLine = {
    variantId: string; quantity: number;
    productId: string; productName: string; businessId: string;
    color: string; size: string | null;
    // price = რასაც იხდის (ფასდაკლებით); oldPrice — მხოლოდ ფასდაკლებისას.
    price: string; oldPrice: string | null; photoUrl: string | null; unit: string | null;
};

export type ShopBuyData = { lines: ShopBuyLine[]; shops: ShopCartShop[] };

/**
 * რას ყიდულობს: კალათიდან (direct = null) — კალათის ყველა საყიდელი ხაზი; ქარდიდან / პროდუქტის გვერდიდან — მხოლოდ ერთი ვარიანტი,
 * კალათას არ ეხება. დამალული ან ამოწურული ხაზი არ ჩანს; რაოდენობა მარაგზე მეტი ვერ იქნება.
 */
export async function getShopBuyData(reader: Reader, customerId: string, direct: { variantId: string; quantity: number } | null): Promise<ShopBuyData> {
    const source = direct
        ? sql`SELECT ${direct.variantId}::text "variantId", ${direct.quantity}::int quantity, now() "createdAt"`
        : sql`SELECT ci."variantId", ci.quantity, ci."createdAt" FROM "ShopCartItem" ci WHERE ci."customerId" = ${customerId}`;
    const rows = await reader.$queryRaw<Array<ShopBuyLine & { stock: string }>>(sql`
        SELECT src."variantId", src.quantity, sp.id "productId", sp.name "productName", sp."businessId",
            c.name color, v.size, coalesce(v."discountPrice", v.price)::text price,
            CASE WHEN v."discountPrice" IS NOT NULL THEN v.price::text END "oldPrice", greatest(${goodStockSql}, 0)::text stock,
            (SELECT ph.url FROM "ShopProductPhoto" ph WHERE ph."colorId" = c.id ORDER BY ph.position LIMIT 1) "photoUrl",
            (SELECT m.unit FROM "Material" m WHERE m.id = v."materialId") unit
        FROM (${source}) src
        JOIN "ShopProductVariant" v ON v.id = src."variantId"
        JOIN "ShopProduct" sp ON sp.id = v."shopProductId"
        JOIN "ShopProductColor" c ON c.id = v."colorId"
        WHERE sp."hiddenAt" IS NULL
        ORDER BY src."createdAt" DESC, src."variantId"
    `);
    const lines: ShopBuyLine[] = [];
    for (const { stock, ...row } of rows) {
        const available = Math.floor(Number(stock));
        const quantity = Math.min(row.quantity, available, MAX_CART_QUANTITY);
        if (quantity < 1) continue;
        lines.push({
            ...row, quantity,
            price: new Decimal(row.price).toFixed(2),
            oldPrice: row.oldPrice === null ? null : new Decimal(row.oldPrice).toFixed(2),
        });
    }
    const shops = await getShopCartShops(reader, [...new Set(lines.map(line => line.businessId))]);
    return { lines, shops };
}

/** ?v=<ვარიანტი>&q=<რაოდენობა> — ერთი პროდუქტის პირდაპირი ყიდვა. არასწორი მნიშვნელობა = კალათიდან ყიდვა. */
export function parseDirectBuy(params: { v?: string | string[]; q?: string | string[] }): { variantId: string; quantity: number } | null {
    const variantId = typeof params.v === "string" ? params.v : null;
    if (!variantId || !/^[A-Za-z0-9_-]{8,40}$/.test(variantId)) return null;
    const quantity = typeof params.q === "string" && /^\d{1,3}$/.test(params.q) ? Number(params.q) : 1;
    return { variantId, quantity: Math.max(1, quantity) };
}
