import "server-only";
import { sql, empty, Decimal, type Sql } from "@prisma/client-runtime-utils";
import { SHOP_CATEGORIES } from "@/lib/marteoshop/categories";

type Reader = { $queryRaw<T>(statement: Sql): Promise<T> };

export type StorefrontCard = {
    id: string; name: string; category: string;
    businessName: string; businessLogoUrl: string | null;
    // მთავარი ფოტო (= photos[0]).
    photoUrl: string | null;
    // ქარდზე გადასაფურცლი ფოტოები (მაქს. 5, ერთი ფერის).
    photos: string[];
    minPrice: string; maxPrice: string;
    // ამოწურული ფერი ქარდზე გაფერმკრთალებულია.
    colors: Array<{ name: string; hex: string; inStock: boolean }>;
    // ქარდიდან კალათაში დასამატებლად: მხოლოდ მარაგის მქონე ვარიანტები (ფერი + ზომა).
    // price = ფასი, რასაც მყიდველი იხდის (ფასდაკლებით, თუ აქვს); oldPrice = ძველი ფასი, მხოლოდ ფასდაკლებისას.
    variants: Array<{ id: string; color: string; hex: string; size: string | null; price: string; oldPrice: string | null }>;
    // ქარდის ფასდაკლების ნიშანი (null — ფასდაკლება არცერთ მარაგის მქონე ვარიანტს არ აქვს).
    // percent — უდიდესი პროცენტი; upTo — პროცენტები / ფასები განსხვავდება („-30%-მდე“);
    // oldPrice — ძველი ფასი, მხოლოდ როცა ყველა ვარიანტს ერთი ფასი და ერთი ძველი ფასი აქვს.
    discount: { percent: number; upTo: boolean; oldPrice: string | null } | null;
    // მოკლე აღწერა ქარდზე (პირველი ~160 სიმბოლო).
    summary: string;
    // მთავარი გვერდის რიგებისთვის: გამოქვეყნების დრო (ISO), რამდენმა მყიდველმა შეინახა, ჯამური დაუზიანებელი მარაგი.
    publishedAt: string; likes: number; stockLeft: number;
};

/**
 * მთავარი გვერდის რიგების დალაგება: new — ბოლოს გამოქვეყნებული; sale — უდიდესი ფასდაკლება (მხოლოდ ფასდაკლებული);
 * liked — ყველაზე მეტჯერ შენახული (მხოლოდ ერთხელ მაინც შენახული); lowStock — ბოლო ცალები (ჯამში ≤ LOW_STOCK_MAX);
 * mix — ყველა პროდუქტი არეულად, რიგი დღეში ერთხელ იცვლება (თბილისის დროით), რომ ერთ დღეს ერთნაირად ჩანდეს;
 * forYou — როგორც mix, მაგრამ მყიდველის ინტერესებით (filters.interests): ~75% მისი კატეგორიებიდან, ~25% სხვებიდან.
 */
export type StorefrontOrder = "new" | "sale" | "liked" | "lowStock" | "mix" | "forYou";
// forYou: ინტერესების წილი სიაში; დანარჩენი — სხვა კატეგორიები, რომ ახალიც „შემოიპაროს“.
const INTEREST_SHARE = 0.75;
export const LOW_STOCK_MAX = 3;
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
    // ფასდაკლებების გვერდი (/shop?view=sale): მხოლოდ პროდუქტები, რომელთა მარაგის მქონე ვარიანტს ფასდაკლება აქვს.
    sale?: boolean;
    order?: StorefrontOrder;
    // forYou-სთვის: ქვეკატეგორია / ჯგუფი → წონა (lib/marteoshop/interests.ts). ცარიელი — უბრალოდ არეული.
    interests?: Record<string, number>;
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
    const order = filters.order ?? "new";
    const orderFilter = order === "sale" ? sql`v."onSale"`
        : order === "liked" ? sql`v.likes > 0`
        : order === "lowStock" ? sql`v."stockLeft" <= ${LOW_STOCK_MAX}`
        : sql`TRUE`;
    const orderBy = order === "sale" ? sql`"maxPercent" DESC,`
        : order === "liked" ? sql`likes DESC,`
        : order === "lowStock" ? sql`"stockLeft" ASC,`
        : order === "mix" ? sql`md5(id || ${tbilisiDate()}::text),`
        : order === "forYou" ? sql`pos,`
        : empty;

    const [row] = await reader.$queryRaw<{ snapshot: Storefront }[]>(sql`
        WITH stock AS MATERIALIZED (
            -- price = რასაც მყიდველი იხდის (ფასდაკლებით); "oldPrice" მხოლოდ ფასდაკლებისას.
            SELECT v.id, v."shopProductId", v."colorId", v.size, v.position, coalesce(v."discountPrice", v.price) price,
                CASE WHEN v."discountPrice" IS NOT NULL THEN v.price END "oldPrice", ${goodStockSql} good
            FROM "ShopProductVariant" v JOIN "ShopProduct" sp ON sp.id = v."shopProductId"
            WHERE sp."hiddenAt" IS NULL
        ), visible AS MATERIALIZED (
            SELECT sp.id, sp."businessId", sp.name, sp.category, left(sp.description, 160) summary, sp."publishedAt", b.name "businessName", b."logoUrl" "businessLogoUrl",
                min(s.price) FILTER (WHERE s.good > 0) "minPrice", max(s.price) FILTER (WHERE s.good > 0) "maxPrice",
                bool_or(s."oldPrice" IS NOT NULL AND s.good > 0) "onSale",
                coalesce(max(round((1 - s.price / s."oldPrice") * 100)) FILTER (WHERE s.good > 0 AND s."oldPrice" > 0), 0)::int "maxPercent",
                sum(s.good) FILTER (WHERE s.good > 0)::int "stockLeft",
                (SELECT count(*)::int FROM "ShopFavorite" f WHERE f."shopProductId" = sp.id) likes
            FROM "ShopProduct" sp
            JOIN "Business" b ON b.id = sp."businessId"
            JOIN stock s ON s."shopProductId" = sp.id
            GROUP BY sp.id, b.id
            HAVING count(*) FILTER (WHERE s.good > 0) > 0
        ), searched AS (
            SELECT v.* FROM visible v WHERE ${search} AND ${businessFilter} AND ${idFilter} AND ${excludeFilter} AND ${filters.sale ? sql`v."onSale"` : sql`TRUE`} AND ${orderFilter}
        ), matching AS (
            SELECT v.* FROM searched v WHERE ${categoryFilter}
        ), pages AS (
            SELECT count(*)::int total, greatest(1, ceil(count(*) / ${pageSize}::numeric))::int "totalPages" FROM matching
        ), paging AS (
            SELECT *, least(${filters.page}::bigint, "totalPages")::int "currentPage" FROM pages
        ), scored AS (
            ${order === "forYou" ? forYouSql(filters.interests ?? {}) : sql`SELECT m.*, 0::float8 pos FROM matching m`}
        ), page_rows AS (
            SELECT *, row_number() OVER (ORDER BY ${preferOrder} ${orderBy} "publishedAt" DESC, id) rank FROM scored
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
                'publishedAt', r."publishedAt" AT TIME ZONE 'UTC', 'likes', r.likes, 'stockLeft', r."stockLeft",
                'businessName', r."businessName", 'businessLogoUrl', r."businessLogoUrl",
                'minPrice', r."minPrice"::text, 'maxPrice', r."maxPrice"::text,
                -- ქარდის ფოტოები: პირველი ფერი, რომელსაც მარაგი აქვს — მისი პირველი 5 ფოტო (ქარდზე გადასაფურცლად; დანარჩენი პროდუქტის გვერდზეა).
                'photos', coalesce((SELECT jsonb_agg(p.url ORDER BY p.position) FROM (
                    SELECT ph.url, ph.position FROM "ShopProductPhoto" ph
                    WHERE ph."colorId" = (SELECT c.id FROM "ShopProductColor" c
                        WHERE c."shopProductId" = r.id AND EXISTS (SELECT 1 FROM "ShopProductPhoto" x WHERE x."colorId" = c.id)
                        ORDER BY EXISTS (SELECT 1 FROM stock s WHERE s."colorId" = c.id AND s.good > 0) DESC, c.position LIMIT 1)
                    ORDER BY ph.position LIMIT 5) p), '[]'::jsonb),
                'colors', coalesce((SELECT jsonb_agg(jsonb_build_object('name', c.name, 'hex', c.hex,
                        'inStock', EXISTS (SELECT 1 FROM stock s WHERE s."colorId" = c.id AND s.good > 0)) ORDER BY c.position)
                    FROM "ShopProductColor" c WHERE c."shopProductId" = r.id), '[]'::jsonb),
                'variants', coalesce((SELECT jsonb_agg(jsonb_build_object('id', s.id, 'color', c.name, 'hex', c.hex, 'size', s.size, 'price', s.price::text, 'oldPrice', s."oldPrice"::text)
                        ORDER BY c.position, s.position)
                    FROM stock s JOIN "ShopProductColor" c ON c.id = s."colorId" WHERE s."shopProductId" = r.id AND s.good > 0), '[]'::jsonb)
            ) ORDER BY r.rank) FROM page_rows r), '[]'::jsonb)
        ) snapshot FROM paging pg
    `);
    for (const item of row.snapshot.items) {
        item.photoUrl = item.photos[0] ?? null;
        item.minPrice = new Decimal(item.minPrice).toFixed(2);
        item.maxPrice = new Decimal(item.maxPrice).toFixed(2);
        for (const variant of item.variants) {
            variant.price = new Decimal(variant.price).toFixed(2);
            variant.oldPrice = variant.oldPrice === null ? null : new Decimal(variant.oldPrice).toFixed(2);
        }
        item.discount = cardDiscount(item.variants);
    }
    return row.snapshot;
}

/**
 * forYou-ს ადგილი სიაში (pos). w — პროდუქტის კატეგორიის წონა (ქვეკატეგორია + ჯგუფი), r — დღის შემთხვევითი რიცხვი (0..1).
 * ინტერესის პროდუქტები ერთმანეთში წონით შემთხვევითად ლაგდება (-ln(r)/w: მეტი წონა — უფრო ხშირად წინ, მაგრამ არა ყოველთვის),
 * დანარჩენები — უბრალოდ შემთხვევითად. მერე ორი სია ერევა: ყოველ ~4 ადგილზე 3 ინტერესიდანაა, 1 — სხვა კატეგორიიდან (პირველი სხვა — მე-3 ადგილზე).
 * რომელიმე სია თუ ამოიწურა, მეორე უბრალოდ გრძელდება. დღის განმავლობაში რიგი იგივეა — ულუფები ერთმანეთს არ იმეორებს.
 */
function forYouSql(interests: Record<string, number>) {
    const weights = JSON.stringify(interests);
    return sql`SELECT t.*, CASE WHEN t.w > 0 THEN (t.n - 1) / ${INTEREST_SHARE}::float8
            ELSE (t.n - 1) / ${1 - INTEREST_SHARE}::float8 + 2.5 END pos
        FROM (SELECT x.*, row_number() OVER (PARTITION BY x.w > 0 ORDER BY CASE WHEN x.w > 0 THEN -ln(x.r) / x.w ELSE x.r END, x.id) n
            FROM (SELECT m.*,
                coalesce((${weights}::jsonb ->> m.category)::float8, 0) + coalesce((${weights}::jsonb ->> split_part(m.category, '/', 1))::float8, 0) w,
                (('x' || substr(md5(m.id || ${tbilisiDate()}::text), 1, 8))::bit(32)::bigint + 1) / 4294967297.0 r
            FROM matching m) x) t`;
}

// დღევანდელი თარიღი თბილისის დროით (2026-12-17) — „mix“ დალაგების თესლი.
const tbilisiDate = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tbilisi" }).format(new Date());

/** ფასდაკლების პროცენტი ქარდისთვის / პროდუქტის გვერდისთვის, მთელ რიცხვამდე დამრგვალებული. */
export function discountPercent(price: string, oldPrice: string) {
    return Math.round((1 - Number(price) / Number(oldPrice)) * 100);
}

// მაღაზიის ქარდიც და დაშბორდის ქარდიც (list.ts) ერთი წესით ითვლის. ფასები ერთნაირად უნდა იყოს ჩაწერილი (toFixed(2)).
export function cardDiscount(variants: Array<{ price: string; oldPrice: string | null }>): StorefrontCard["discount"] {
    if (!variants.some(variant => variant.oldPrice)) return null;
    const percents = variants.map(variant => variant.oldPrice ? discountPercent(variant.price, variant.oldPrice) : 0);
    const first = variants[0];
    const samePrice = variants.every(variant => variant.price === first.price && variant.oldPrice === first.oldPrice);
    return {
        percent: Math.max(...percents),
        upTo: !samePrice && percents.some(percent => percent !== percents[0]),
        oldPrice: samePrice ? first.oldPrice : null,
    };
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

/**
 * ერთი მაღაზიის გვერდისთვის (ლაიმისფერი ზოლი და კატეგორიების სია): რამდენი პროდუქტი ჩანს, რომელ კატეგორიაში
 * (ჯგუფის გასაღები → რაოდენობა), რამდენს აქვს ფასდაკლება (მარაგში მყოფ ვარიანტზე) და რა წლიდანაა მართეოზე.
 * ძებნისგან დამოუკიდებელია, რომ ზოლი და კატეგორიების სია ძებნისას არ იცვლებოდეს.
 */
export type ShopOverview = { products: number; discounts: number; joinedYear: number; groups: Record<string, number> };

export async function getShopOverview(reader: Reader, businessId: string): Promise<ShopOverview> {
    const [row] = await reader.$queryRaw<{ overview: Omit<ShopOverview, "groups"> & { groups: Record<string, number> | null } }[]>(sql`
        WITH visible AS (
            SELECT sp.id, split_part(sp.category, '/', 1) "group", bool_or(v."discountPrice" IS NOT NULL) discounted
            FROM "ShopProductVariant" v JOIN "ShopProduct" sp ON sp.id = v."shopProductId"
            WHERE sp."businessId" = ${businessId} AND sp."hiddenAt" IS NULL AND ${goodStockSql} > 0
            GROUP BY sp.id
        )
        SELECT jsonb_build_object(
            'products', (SELECT count(*)::int FROM visible),
            'discounts', (SELECT count(*) FILTER (WHERE discounted)::int FROM visible),
            'joinedYear', (SELECT extract(year FROM "createdAt")::int FROM "Business" WHERE id = ${businessId}),
            'groups', (SELECT jsonb_object_agg("group", n) FROM (SELECT "group", count(*)::int n FROM visible GROUP BY 1) g)
        ) overview
    `);
    return { ...row.overview, groups: row.overview.groups ?? {} };
}

export type StorefrontShop = { id: string; name: string; logoUrl: string | null; coverUrl: string | null; slug: string };

/** მაღაზია მისამართით (/shop/<slug>). */
export async function getShopBySlug(reader: Reader, slug: string): Promise<StorefrontShop | null> {
    const [row] = await reader.$queryRaw<StorefrontShop[]>(sql`
        SELECT id, name, "logoUrl", "shopCoverUrl" "coverUrl", "shopSlug" slug FROM "Business" WHERE "shopSlug" = ${slug}
    `);
    return row ?? null;
}

/**
 * მთავარი გვერდის ჰერო-კარუსელისთვის: ფასდაკლებული პროდუქტების რაოდენობა და ყველაზე დიდი ფასდაკლება (%),
 * მხოლოდ მარაგში მყოფ ვარიანტებზე, და რამდენიმე მაღაზია (ყველაზე მეტი პროდუქტით) ლოგოებისთვის.
 */
export type ShopHeroData = {
    sale: { products: number; maxPercent: number };
    shops: { name: string; slug: string; logoUrl: string | null }[];
};

export async function getShopHeroData(reader: Reader): Promise<ShopHeroData> {
    const [row] = await reader.$queryRaw<{ data: ShopHeroData }[]>(sql`
        WITH good AS (
            SELECT sp.id, sp."businessId", v.price, v."discountPrice"
            FROM "ShopProductVariant" v JOIN "ShopProduct" sp ON sp.id = v."shopProductId"
            WHERE sp."hiddenAt" IS NULL AND ${goodStockSql} > 0
        )
        SELECT jsonb_build_object(
            'sale', jsonb_build_object(
                'products', (SELECT count(DISTINCT id)::int FROM good WHERE "discountPrice" IS NOT NULL),
                'maxPercent', coalesce((SELECT max(round((1 - "discountPrice" / price) * 100))::int
                    FROM good WHERE "discountPrice" IS NOT NULL AND price > 0), 0)
            ),
            'shops', coalesce((SELECT jsonb_agg(jsonb_build_object('name', b.name, 'slug', b."shopSlug", 'logoUrl', b."logoUrl") ORDER BY s.n DESC, b.name)
                FROM (SELECT "businessId", count(DISTINCT id) n FROM good GROUP BY 1 ORDER BY 2 DESC LIMIT 8) s
                JOIN "Business" b ON b.id = s."businessId"
                WHERE b."shopSlug" IS NOT NULL), '[]'::jsonb)
        ) data
    `);
    return row?.data ?? { sale: { products: 0, maxPercent: 0 }, shops: [] };
}

export type ShopDirectoryItem = { name: string; slug: string; logoUrl: string | null };

/** მაღაზიების სია (/shop?view=shops): მხოლოდ ის მაღაზიები, რომლებსაც ერთი ხილული პროდუქტი მაინც აქვს. დალაგება კლიენტზეა (ანბანით). */
export async function getShopDirectory(reader: Reader): Promise<ShopDirectoryItem[]> {
    return reader.$queryRaw<ShopDirectoryItem[]>(sql`
        SELECT b.name, b."shopSlug" slug, b."logoUrl"
        FROM "Business" b
        WHERE b."shopSlug" IS NOT NULL AND EXISTS (
            SELECT 1 FROM "ShopProductVariant" v JOIN "ShopProduct" sp ON sp.id = v."shopProductId"
            WHERE sp."businessId" = b.id AND sp."hiddenAt" IS NULL AND ${goodStockSql} > 0
        )
    `);
}
