import "server-only";
import { sql, Decimal, type Sql } from "@prisma/client-runtime-utils";
import { cardDiscount, type StorefrontCard } from "@/lib/marteoshop/storefront";

type Reader = { $queryRaw<T>(statement: Sql): Promise<T> };

/**
 * visible — მაღაზიაში ჩანს; out_of_stock — არცერთ ვარიანტს დაუზიანებელი მარაგი არ აქვს (ავტომატურად დამალულია);
 * hidden — ბიზნესმა თვითონ დამალა.
 */
export type ShopProductStatus = "visible" | "out_of_stock" | "hidden";
export type ShopProductCard = {
    id: string; name: string; category: string; photoUrl: string | null;
    colors: Array<{ name: string; hex: string }>;
    // minPrice / maxPrice — ფასი ფასდაკლებით (რასაც მყიდველი იხდის); discount — როგორც მაღაზიის ქარდზე, ყველა ვარიანტიდან (მარაგის მიუხედავად).
    minPrice: string; maxPrice: string;
    discount: StorefrontCard["discount"];
    variants: number; inStockVariants: number; goodStock: string;
    status: ShopProductStatus; publishedAt: string;
};
export type ShopProductList = { items: ShopProductCard[]; total: number; currentPage: number; totalPages: number };

const PAGE_SIZE = 24;

// დაუზიანებელი მარაგი ვარიანტზე: პროდუქტისთვის — მიღებული პარტიები (როგორც შეკვეთის ფანჯარაში),
// მასალისთვის — currentStock (წუნდებული უკვე გამოკლებულია).
export async function getShopProductList(reader: Reader, businessId: string, q: string, requestedPage: number): Promise<ShopProductList> {
    const words = q.slice(0, 150).split(/\s+/).filter(Boolean).slice(0, 8);
    const search = words.length
        ? words.map(word => sql`sp.name ILIKE ${`%${word}%`}`).reduce((all, next) => sql`${all} AND ${next}`)
        : sql`TRUE`;
    const [row] = await reader.$queryRaw<{ snapshot: ShopProductList }[]>(sql`
        WITH matching AS MATERIALIZED (
            SELECT sp.id, sp.name, sp.category, sp."hiddenAt", sp."publishedAt" FROM "ShopProduct" sp
            WHERE sp."businessId" = ${businessId} AND ${search}
        ), pages AS (
            SELECT count(*)::int total, greatest(1, ceil(count(*) / ${PAGE_SIZE}::numeric))::int "totalPages" FROM matching
        ), paging AS (
            SELECT *, least(${requestedPage}::bigint, "totalPages")::int "currentPage" FROM pages
        ), page_rows AS (
            SELECT * FROM matching ORDER BY "publishedAt" DESC, id
            LIMIT ${PAGE_SIZE} OFFSET (SELECT ("currentPage" - 1) * ${PAGE_SIZE} FROM paging)
        ), stock AS (
            SELECT v."shopProductId", coalesce(v."discountPrice", v.price) price, CASE WHEN v."discountPrice" IS NOT NULL THEN v.price END "oldPrice",
                CASE WHEN v."materialId" IS NOT NULL
                    THEN coalesce((SELECT m."currentStock" FROM "Material" m WHERE m.id = v."materialId"), 0)
                    ELSE (SELECT coalesce(sum(l."remainingQuantity" - l."remainingDefectiveQuantity"), 0)
                        FROM "InventoryStockLot" l
                        LEFT JOIN "PurchaseItem" pi ON pi.id = l."purchaseItemId"
                        LEFT JOIN "Purchase" b ON b.id = pi."purchaseId"
                        WHERE l."inventoryItemId" = v."inventoryItemId"
                          AND (l."purchaseItemId" IS NULL OR (b."businessId" = ${businessId} AND b."receiptStatus" = 'RECEIVED')))
                END good
            FROM "ShopProductVariant" v WHERE v."shopProductId" IN (SELECT id FROM page_rows)
        ), cards AS (
            SELECT r.*,
                (SELECT ph.url FROM "ShopProductPhoto" ph JOIN "ShopProductColor" c ON c.id = ph."colorId"
                    WHERE c."shopProductId" = r.id ORDER BY c.position, ph.position LIMIT 1) "photoUrl",
                coalesce((SELECT jsonb_agg(jsonb_build_object('name', c.name, 'hex', c.hex) ORDER BY c.position)
                    FROM "ShopProductColor" c WHERE c."shopProductId" = r.id), '[]'::jsonb) colors,
                s."minPrice", s."maxPrice", s.variants, s."inStock", s.good, s.prices
            FROM page_rows r CROSS JOIN LATERAL (
                SELECT min(price)::text "minPrice", max(price)::text "maxPrice", count(*)::int variants,
                    count(*) FILTER (WHERE good > 0)::int "inStock", coalesce(sum(greatest(good, 0)), 0)::text good,
                    coalesce(jsonb_agg(jsonb_build_object('price', price::text, 'oldPrice', "oldPrice"::text)), '[]'::jsonb) prices
                FROM stock WHERE stock."shopProductId" = r.id
            ) s
        )
        SELECT jsonb_build_object('total', pg.total, 'currentPage', pg."currentPage", 'totalPages', pg."totalPages",
            'items', coalesce((SELECT jsonb_agg(jsonb_build_object(
                'id', c.id, 'name', c.name, 'category', c.category, 'photoUrl', c."photoUrl", 'colors', c.colors,
                'minPrice', coalesce(c."minPrice", '0'), 'maxPrice', coalesce(c."maxPrice", '0'),
                'prices', c.prices, 'variants', c.variants, 'inStockVariants', c."inStock", 'goodStock', c.good,
                'status', CASE WHEN c."hiddenAt" IS NOT NULL THEN 'hidden' WHEN c."inStock" = 0 THEN 'out_of_stock' ELSE 'visible' END,
                'publishedAt', c."publishedAt"
            ) ORDER BY c."publishedAt" DESC, c.id) FROM cards c), '[]'::jsonb)
        ) snapshot FROM paging pg
    `);
    for (const item of row.snapshot.items as Array<ShopProductCard & { prices?: Array<{ price: string; oldPrice: string | null }> }>) {
        const prices = (item.prices ?? []).map(entry => ({ price: new Decimal(entry.price).toFixed(2), oldPrice: entry.oldPrice === null ? null : new Decimal(entry.oldPrice).toFixed(2) }));
        delete item.prices;
        item.discount = cardDiscount(prices);
        item.minPrice = new Decimal(item.minPrice).toFixed(2);
        item.maxPrice = new Decimal(item.maxPrice).toFixed(2);
        item.goodStock = new Decimal(item.goodStock).toString();
    }
    return row.snapshot;
}
