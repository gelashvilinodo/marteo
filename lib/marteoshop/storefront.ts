import "server-only";
import { sql, empty, Decimal, type Sql } from "@prisma/client-runtime-utils";
import { SHOP_CATEGORIES } from "@/lib/marteoshop/categories";

type Reader = { $queryRaw<T>(statement: Sql): Promise<T> };

export type StorefrontCard = {
    id: string; name: string; category: string;
    businessName: string; businessLogoUrl: string | null;
    photoUrl: string | null;
    minPrice: string; maxPrice: string;
    // ამოწურული ფერი ქარდზე გაფერმკრთალებულია.
    colors: Array<{ name: string; hex: string; inStock: boolean }>;
    // ქარდიდან კალათაში დასამატებლად: მხოლოდ მარაგის მქონე ვარიანტები (ფერი + ზომა).
    variants: Array<{ id: string; color: string; hex: string; size: string | null; price: string }>;
    // მოკლე აღწერა ქარდზე (პირველი ~160 სიმბოლო).
    summary: string;
};
export type Storefront = {
    items: StorefrontCard[]; total: number; currentPage: number; totalPages: number;
    // ხილული პროდუქტების რაოდენობა კატეგორიებში (ჯგუფიც და ქვეკატეგორიაც), ძებნის გათვალისწინებით.
    counts: Record<string, number>;
};

const PAGE_SIZE = 24;
const GROUP_KEYS = new Set(SHOP_CATEGORIES.map(group => group.key));
const SUB_KEYS = new Set(SHOP_CATEGORIES.flatMap(group => group.children.map(child => child.key)));

/**
 * ვარიანტის დაუზიანებელი მარაგი მთავარი მარაგიდან (ალიასები: v = ShopProductVariant, sp = ShopProduct).
 * მასალის currentStock დაზიანებულს უკვე აკლებს; პროდუქტისთვის შესყიდვის ლოტი მხოლოდ მიღებულის შემდეგ ითვლება.
 */
export const goodStockSql = sql`CASE WHEN v."materialId" IS NOT NULL
    THEN coalesce((SELECT m."currentStock" FROM "Material" m WHERE m.id = v."materialId"), 0)
    ELSE (SELECT coalesce(sum(l."remainingQuantity" - l."remainingDefectiveQuantity"), 0)
        FROM "InventoryStockLot" l
        LEFT JOIN "PurchaseItem" pi ON pi.id = l."purchaseItemId"
        LEFT JOIN "Purchase" b ON b.id = pi."purchaseId"
        WHERE l."inventoryItemId" = v."inventoryItemId"
          AND (l."purchaseItemId" IS NULL OR (b."businessId" = sp."businessId" AND b."receiptStatus" = 'RECEIVED')))
END`;

/** მხოლოდ ცნობილი გასაღები: ჯგუფი ("bags") ან ქვეკატეგორია ("bags/handbags"). */
export function parseShopCategory(value: unknown) {
    return typeof value === "string" && (GROUP_KEYS.has(value) || SUB_KEYS.has(value)) ? value : "";
}

/**
 * მაღაზიაში ჩანს პროდუქტი, რომელიც ბიზნესს არ დაუმალავს და რომლის ერთ ვარიანტს მაინც აქვს დაუზიანებელი მარაგი.
 * მარაგი ყოველ ჯერზე მთავარი მარაგიდან ითვლება, ამიტომ შეკვეთით მოკლება აქაც მაშინვე ჩანს.
 */
export async function getStorefront(reader: Reader, filters: {
    category: string; q: string; page: number; businessId?: string; productIds?: string[];
    // პროდუქტის გვერდის ქვედა ზოლებისთვის: ეს პროდუქტი / ეს მაღაზია გამოირიცხება, რაოდენობა შეზღუდულია,
    // და ეს ქვეკატეგორია (preferCategory) პირველ რიგში მოდის.
    excludeProductId?: string; excludeBusinessId?: string; limit?: number; preferCategory?: string;
}): Promise<Storefront> {
    const words = filters.q.slice(0, 150).split(/\s+/).filter(Boolean).slice(0, 8);
    const search = words.length
        ? words.map(word => sql`(v.name ILIKE ${`%${word}%`} OR v."businessName" ILIKE ${`%${word}%`})`).reduce((all, next) => sql`${all} AND ${next}`)
        : sql`TRUE`;
    const category = filters.category;
    const categoryFilter = !category ? sql`TRUE`
        : SUB_KEYS.has(category) ? sql`v.category = ${category}`
        : sql`v.category LIKE ${`${category}/%`}`;

    // „ამ მაღაზიის ყველა პროდუქტი“: მხოლოდ ერთი ბიზნესის პროდუქტები.
    const businessFilter = filters.businessId ? sql`v."businessId" = ${filters.businessId}` : sql`TRUE`;
    // შენახულების გვერდი: მხოლოდ ეს პროდუქტები.
    const pageSize = filters.limit ? Math.max(1, Math.min(filters.limit, 48)) : filters.productIds ? Math.max(1, filters.productIds.length) : PAGE_SIZE;
    const idFilter = filters.productIds ? sql`v.id = ANY(${filters.productIds}::text[])` : sql`TRUE`;
    const excludeFilter = sql`${filters.excludeProductId ? sql`v.id <> ${filters.excludeProductId}` : sql`TRUE`}
        AND ${filters.excludeBusinessId ? sql`v."businessId" <> ${filters.excludeBusinessId}` : sql`TRUE`}`;
    const preferOrder = filters.preferCategory && SUB_KEYS.has(filters.preferCategory) ? sql`(category = ${filters.preferCategory}) DESC,` : empty;

    const [row] = await reader.$queryRaw<{ snapshot: Storefront }[]>(sql`
        WITH stock AS MATERIALIZED (
            SELECT v.id, v."shopProductId", v."colorId", v.size, v.position, v.price, ${goodStockSql} good
            FROM "ShopProductVariant" v JOIN "ShopProduct" sp ON sp.id = v."shopProductId"
            WHERE sp."hiddenAt" IS NULL
        ), visible AS MATERIALIZED (
            SELECT sp.id, sp."businessId", sp.name, sp.category, left(sp.description, 160) summary, sp."publishedAt", b.name "businessName", b."logoUrl" "businessLogoUrl",
                min(s.price) FILTER (WHERE s.good > 0) "minPrice", max(s.price) FILTER (WHERE s.good > 0) "maxPrice"
            FROM "ShopProduct" sp
            JOIN "Business" b ON b.id = sp."businessId"
            JOIN stock s ON s."shopProductId" = sp.id
            GROUP BY sp.id, b.id
            HAVING count(*) FILTER (WHERE s.good > 0) > 0
        ), searched AS (
            SELECT v.* FROM visible v WHERE ${search} AND ${businessFilter} AND ${idFilter} AND ${excludeFilter}
        ), matching AS (
            SELECT v.* FROM searched v WHERE ${categoryFilter}
        ), pages AS (
            SELECT count(*)::int total, greatest(1, ceil(count(*) / ${pageSize}::numeric))::int "totalPages" FROM matching
        ), paging AS (
            SELECT *, least(${filters.page}::bigint, "totalPages")::int "currentPage" FROM pages
        ), page_rows AS (
            SELECT *, row_number() OVER (ORDER BY ${preferOrder} "publishedAt" DESC, id) rank FROM matching
            ORDER BY rank
            LIMIT ${pageSize} OFFSET (SELECT ("currentPage" - 1) * ${pageSize} FROM paging)
        ), counts AS (
            SELECT key, count(*)::int n FROM (
                SELECT category key FROM searched
                UNION ALL SELECT split_part(category, '/', 1) FROM searched
            ) k GROUP BY key
        )
        SELECT jsonb_build_object('total', pg.total, 'currentPage', pg."currentPage", 'totalPages', pg."totalPages",
            'counts', coalesce((SELECT jsonb_object_agg(key, n) FROM counts), '{}'::jsonb),
            'items', coalesce((SELECT jsonb_agg(jsonb_build_object(
                'id', r.id, 'name', r.name, 'category', r.category, 'summary', r.summary,
                'businessName', r."businessName", 'businessLogoUrl', r."businessLogoUrl",
                'minPrice', r."minPrice"::text, 'maxPrice', r."maxPrice"::text,
                -- მთავარი ფოტო: პირველი ფერი, რომელსაც მარაგი აქვს.
                'photoUrl', (SELECT ph.url FROM "ShopProductColor" c JOIN "ShopProductPhoto" ph ON ph."colorId" = c.id
                    WHERE c."shopProductId" = r.id
                    ORDER BY EXISTS (SELECT 1 FROM stock s WHERE s."colorId" = c.id AND s.good > 0) DESC, c.position, ph.position LIMIT 1),
                'colors', coalesce((SELECT jsonb_agg(jsonb_build_object('name', c.name, 'hex', c.hex,
                        'inStock', EXISTS (SELECT 1 FROM stock s WHERE s."colorId" = c.id AND s.good > 0)) ORDER BY c.position)
                    FROM "ShopProductColor" c WHERE c."shopProductId" = r.id), '[]'::jsonb),
                'variants', coalesce((SELECT jsonb_agg(jsonb_build_object('id', s.id, 'color', c.name, 'hex', c.hex, 'size', s.size, 'price', s.price::text)
                        ORDER BY c.position, s.position)
                    FROM stock s JOIN "ShopProductColor" c ON c.id = s."colorId" WHERE s."shopProductId" = r.id AND s.good > 0), '[]'::jsonb)
            ) ORDER BY r.rank) FROM page_rows r), '[]'::jsonb)
        ) snapshot FROM paging pg
    `);
    for (const item of row.snapshot.items) {
        item.minPrice = new Decimal(item.minPrice).toFixed(2);
        item.maxPrice = new Decimal(item.maxPrice).toFixed(2);
        for (const variant of item.variants) variant.price = new Decimal(variant.price).toFixed(2);
    }
    return row.snapshot;
}

/** მთავარი გვერდის ზოლისთვის: რამდენი მაღაზია და პროდუქტი ჩანს ახლა (იგივე წესით, რაც ბადეში — დაუმალავი და მარაგით). */
export async function getStorefrontTotals(reader: Reader): Promise<{ shops: number; products: number }> {
    const [row] = await reader.$queryRaw<{ shops: number; products: number }[]>(sql`
        SELECT count(DISTINCT sp."businessId")::int shops, count(DISTINCT sp.id)::int products
        FROM "ShopProductVariant" v JOIN "ShopProduct" sp ON sp.id = v."shopProductId"
        WHERE sp."hiddenAt" IS NULL AND ${goodStockSql} > 0
    `);
    return row ?? { shops: 0, products: 0 };
}

export type StorefrontShop = { id: string; name: string; logoUrl: string | null; slug: string };

/** მაღაზია მისამართით (/shop/<slug>). */
export async function getShopBySlug(reader: Reader, slug: string): Promise<StorefrontShop | null> {
    const [row] = await reader.$queryRaw<StorefrontShop[]>(sql`
        SELECT id, name, "logoUrl", "shopSlug" slug FROM "Business" WHERE "shopSlug" = ${slug}
    `);
    return row ?? null;
}
