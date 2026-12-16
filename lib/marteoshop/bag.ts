import "server-only";
import { sql, Decimal, type Sql } from "@prisma/client-runtime-utils";
import { goodStockSql } from "@/lib/marteoshop/storefront";

type Reader = { $queryRaw<T>(statement: Sql): Promise<T> };

/** მყიდველის შენახულები (პროდუქტის id-ები, ბოლოს დამატებული პირველი) და კალათა (ვარიანტი → რაოდენობა). */
export type ShopBag = { favorites: string[]; cart: Record<string, number> };

export const EMPTY_BAG: ShopBag = { favorites: [], cart: {} };
export const MAX_CART_QUANTITY = 999;
export const MAX_FAVORITES = 500;
export const MAX_CART_LINES = 100;

/** ჰედერის მთვლელებისთვის და ღილაკების საწყისი მდგომარეობისთვის (layout-ში ერთხელ იტვირთება). */
export async function getShopBag(reader: Reader, customerId: string): Promise<ShopBag> {
    const [row] = await reader.$queryRaw<{ favorites: string[] | null; cart: Record<string, number> | null }[]>(sql`
        SELECT
            (SELECT array_agg("shopProductId" ORDER BY "createdAt" DESC) FROM "ShopFavorite" WHERE "customerId" = ${customerId}) favorites,
            (SELECT jsonb_object_agg("variantId", quantity) FROM "ShopCartItem" WHERE "customerId" = ${customerId}) cart
    `);
    return { favorites: row?.favorites ?? [], cart: row?.cart ?? {} };
}

export type ShopCartLine = {
    variantId: string; quantity: number;
    productId: string; productName: string;
    businessId: string; businessName: string; businessSlug: string | null;
    color: string; hex: string; size: string | null;
    // price = რასაც მყიდველი იხდის (ფასდაკლებით, თუ აქვს); oldPrice = ძველი ფასი, მხოლოდ ფასდაკლებისას.
    price: string; oldPrice: string | null; stock: string; photoUrl: string | null;
    // პროდუქტი ბიზნესმა დამალა — ყიდვა აღარ შეიძლება, მაგრამ ხაზი ჩანს, რომ მყიდველმა წაშალოს.
    hidden: boolean;
    unit: string | null;
    /** ამავე პროდუქტის ყველა ვარიანტი (მიმდინარის ჩათვლით) — კალათიდან ფერის / ზომის შესაცვლელად. */
    options: ShopCartOption[];
};

export type ShopCartOption = { id: string; color: string; hex: string; size: string | null; price: string; oldPrice: string | null; stock: string; photoUrl: string | null };

/** კალათის გვერდის ხაზები: ფასი და მარაგი ყოველთვის ახლანდელია (მთავარი მარაგიდან). */
export async function getShopCartLines(reader: Reader, customerId: string): Promise<ShopCartLine[]> {
    const rows = await reader.$queryRaw<ShopCartLine[]>(sql`
        SELECT ci."variantId", ci.quantity, sp.id "productId", sp.name "productName",
            b.id "businessId", b.name "businessName", b."shopSlug" "businessSlug",
            c.name color, c.hex, v.size, coalesce(v."discountPrice", v.price)::text price,
            CASE WHEN v."discountPrice" IS NOT NULL THEN v.price::text END "oldPrice", greatest(${goodStockSql}, 0)::text stock,
            (SELECT ph.url FROM "ShopProductPhoto" ph WHERE ph."colorId" = c.id ORDER BY ph.position LIMIT 1) "photoUrl",
            sp."hiddenAt" IS NOT NULL hidden,
            (SELECT m.unit FROM "Material" m WHERE m.id = v."materialId") unit,
            -- შიდა ალიასი v ჩრდილავს გარეს, რომ goodStockSql ყოველ ვარიანტზე ითვლიდეს.
            (SELECT coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'color', oc.name, 'hex', oc.hex, 'size', v.size,
                    'price', coalesce(v."discountPrice", v.price)::text,
                    'oldPrice', CASE WHEN v."discountPrice" IS NOT NULL THEN v.price::text END, 'stock', greatest(${goodStockSql}, 0)::text,
                    'photoUrl', (SELECT ph.url FROM "ShopProductPhoto" ph WHERE ph."colorId" = oc.id ORDER BY ph.position LIMIT 1))
                    ORDER BY oc.position, v.position), '[]'::jsonb)
                FROM "ShopProductVariant" v JOIN "ShopProductColor" oc ON oc.id = v."colorId"
                WHERE v."shopProductId" = sp.id) options
        FROM "ShopCartItem" ci
        JOIN "ShopProductVariant" v ON v.id = ci."variantId"
        JOIN "ShopProduct" sp ON sp.id = v."shopProductId"
        JOIN "ShopProductColor" c ON c.id = v."colorId"
        JOIN "Business" b ON b.id = sp."businessId"
        WHERE ci."customerId" = ${customerId}
        ORDER BY ci."createdAt" DESC, ci.id
    `);
    for (const row of rows) {
        row.price = new Decimal(row.price).toFixed(2);
        row.oldPrice = row.oldPrice === null ? null : new Decimal(row.oldPrice).toFixed(2);
        row.stock = new Decimal(row.stock).toString();
        for (const option of row.options) {
            option.price = new Decimal(option.price).toFixed(2);
            option.oldPrice = option.oldPrice === null ? null : new Decimal(option.oldPrice).toFixed(2);
            option.stock = new Decimal(option.stock).toString();
        }
    }
    return rows;
}

/**
 * კალათის მაღაზიები: ლოგო, სახელი, მისამართი და მიწოდება (ფასი ადგილების მიხედვით + „უფასო X ₾-დან“).
 * rates-ში მხოლოდ ის ადგილებია, სადაც აწვდის; ფასები "5.00" ფორმითაა.
 */
export type ShopCartShop = {
    id: string; name: string; slug: string | null; logoUrl: string | null;
    freeFrom: string | null; rates: Partial<Record<string, string>>;
};

export async function getShopCartShops(reader: Reader, businessIds: string[]): Promise<ShopCartShop[]> {
    if (!businessIds.length) return [];
    return reader.$queryRaw<ShopCartShop[]>(sql`
        SELECT b.id, b.name, b."shopSlug" slug, b."logoUrl" "logoUrl", b."shopFreeDeliveryFrom"::text "freeFrom",
            coalesce((SELECT jsonb_object_agg(r.zone::text, r.price::text) FROM "ShopDeliveryRate" r WHERE r."businessId" = b.id), '{}'::jsonb) rates
        FROM "Business" b WHERE b.id = ANY(${businessIds}::text[])
    `);
}
