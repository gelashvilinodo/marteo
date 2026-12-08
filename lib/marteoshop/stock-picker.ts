import "server-only";
import { sql, Decimal, type Sql } from "@prisma/client-runtime-utils";

type Reader = { $queryRaw<T>(statement: Sql): Promise<T> };

/** მარაგის ერთი ვარიანტი ან მასალა მაღაზიის ფანჯრისთვის. goodStock — მხოლოდ დაუზიანებელი. */
export type ShopStockItem = {
    source: "INVENTORY" | "MATERIAL";
    id: string; sku: string; name: string; brand: string; category: string; description: string;
    color: string; size: string; unit: string | null; imageUrl: string | null; salePrice: string | null;
    goodStock: string;
    // უკვე გამოქვეყნებულია მაღაზიაში (ერთი ვარიანტი მხოლოდ ერთხელ).
    inShop: boolean;
};
export type ShopStockPage = { items: ShopStockItem[]; currentPage: number; totalPages: number; total: number };

export type ShopStockQuery = {
    kind: "products" | "materials";
    q: string;
    page: number;
    // „სხვა ფერი / სხვა ზომა“: ამ სახელის ვარიანტები სიის თავში, უკვე არჩეულები კი არ ჩანს.
    preferName: string;
    excludeIds: string[];
    // რედაქტირებადი პროდუქტის id ან ცარიელი.
    editingId: string;
};

const PAGE_SIZE = 20;

function searchFilter(words: string[], columns: (pattern: string) => Sql) {
    if (!words.length) return sql`TRUE`;
    return words.map(word => columns(`%${word}%`)).reduce((all, next) => sql`${all} AND ${next}`);
}

// მარაგი შეკვეთის ფანჯრის მსგავსადაა დათვლილი (მიღებული პარტიები), ოღონდ ამოწურული ვარიანტებიც ჩანს:
// ბიზნესს შეუძლია მაღაზიისთვის წინასწარ მოამზადოს ის, რასაც ელოდება.
// editingId: რედაქტირებისას ამ პროდუქტის საკუთარი ვარიანტები „უკვე მაღაზიაშია“-დ არ ითვლება.
function stockRows(kind: "products" | "materials", businessId: string, filter: (alias: "m" | "i") => Sql, editingId: string) {
    return kind === "materials"
        ? sql`
            SELECT m.id, ''::text sku, m.name, coalesce(m.brand,'') brand, coalesce(m.category,'') category,
                coalesce(m.description,'') description, coalesce(m.color,'') color, coalesce(m.size,'') size,
                m.unit, m."imageUrl", NULL::text "salePrice", m."currentStock"::text "goodStock",
                EXISTS (SELECT 1 FROM "ShopProductVariant" v WHERE v."materialId" = m.id AND v."shopProductId" <> ${editingId}) "inShop", m.id "groupId"
            FROM "Material" m
            WHERE m."businessId" = ${businessId} AND ${filter("m")}`
        : sql`
            SELECT i.id, i.sku, p.name, coalesce(p.brand,'') brand, coalesce(p.category,'') category,
                coalesce(p.description,'') description, coalesce(i.color,'') color, coalesce(i.size,'') size,
                NULL::text unit, i."imageUrl", i."salePrice"::text "salePrice",
                (SELECT coalesce(sum(l."remainingQuantity" - l."remainingDefectiveQuantity"), 0)
                    FROM "InventoryStockLot" l
                    LEFT JOIN "PurchaseItem" pi ON pi.id = l."purchaseItemId"
                    LEFT JOIN "Purchase" b ON b.id = pi."purchaseId"
                    WHERE l."inventoryItemId" = i.id
                      AND (l."purchaseItemId" IS NULL OR (b."businessId" = ${businessId} AND b."receiptStatus" = 'RECEIVED')))::text "goodStock",
                EXISTS (SELECT 1 FROM "ShopProductVariant" v WHERE v."inventoryItemId" = i.id AND v."shopProductId" <> ${editingId}) "inShop", i."productId" "groupId"
            FROM "InventoryItem" i JOIN "Product" p ON p.id = i."productId" AND p."businessId" = ${businessId}
            WHERE i."businessId" = ${businessId} AND ${filter("i")}`;
}

const itemJson = (kind: "products" | "materials") => sql`jsonb_build_object(
    'source', ${kind === "materials" ? "MATERIAL" : "INVENTORY"}::text,
    'id', r.id, 'sku', r.sku, 'name', r.name, 'brand', r.brand, 'category', r.category,
    'description', r.description, 'color', r.color, 'size', r.size, 'unit', r.unit,
    'imageUrl', r."imageUrl", 'salePrice', r."salePrice", 'goodStock', r."goodStock", 'inShop', r."inShop")`;

function normalize(items: ShopStockItem[]) {
    for (const item of items) {
        if (item.salePrice !== null) item.salePrice = new Decimal(item.salePrice).toFixed(2);
        item.goodStock = new Decimal(item.goodStock).toString();
    }
    return items;
}

/** რედაქტირებისთვის: კონკრეტული ვარიანტები (გამორთულიც), იმავე სახით, როგორც სიაში. */
export async function getShopStockItems(reader: Reader, businessId: string, kind: "products" | "materials", ids: string[], editingId: string) {
    if (!ids.length) return new Map<string, ShopStockItem>();
    const [row] = await reader.$queryRaw<{ items: ShopStockItem[] }[]>(sql`
        SELECT coalesce(jsonb_agg(${itemJson(kind)}), '[]'::jsonb) items
        FROM (${stockRows(kind, businessId, alias => alias === "m" ? sql`m.id = ANY(${ids}::text[])` : sql`i.id = ANY(${ids}::text[])`, editingId)}) r
    `);
    return new Map(normalize(row.items).map(item => [item.id, item]));
}

export async function getShopStockPage(reader: Reader, businessId: string, query: ShopStockQuery): Promise<ShopStockPage> {
    const words = query.q.slice(0, 150).split(/\s+/).filter(Boolean).slice(0, 8);
    const prefer = query.preferName.trim().toLowerCase().slice(0, 300);
    const exclude = query.excludeIds.slice(0, 200);
    const excludeFilter = exclude.length ? sql`NOT (x.id = ANY(${exclude}::text[]))` : sql`TRUE`;
    const matching = stockRows(query.kind, businessId, alias => alias === "m"
        ? searchFilter(words, pattern => sql`(m.name ILIKE ${pattern} OR m.category ILIKE ${pattern} OR m.color ILIKE ${pattern} OR m.size ILIKE ${pattern} OR m.brand ILIKE ${pattern})`)
        : sql`i."isActive" AND ${searchFilter(words, pattern => sql`(i.sku ILIKE ${pattern} OR i.color ILIKE ${pattern} OR i.size ILIKE ${pattern} OR p.name ILIKE ${pattern} OR p.brand ILIKE ${pattern} OR p.category ILIKE ${pattern})`)}`,
        query.editingId);

    const [row] = await reader.$queryRaw<{ snapshot: ShopStockPage }[]>(sql`
        WITH matching AS MATERIALIZED (
            SELECT x.*, CASE WHEN ${prefer} <> '' AND lower(trim(x.name)) = ${prefer} THEN 0 ELSE 1 END rank
            FROM (${matching}) x WHERE ${excludeFilter}
        ), pages AS (
            SELECT count(*)::int total, greatest(1, ceil(count(*) / ${PAGE_SIZE}::numeric))::int "totalPages" FROM matching
        ), paging AS (
            SELECT *, least(${query.page}::bigint, "totalPages")::int "currentPage" FROM pages
        ), page_rows AS (
            SELECT * FROM matching ORDER BY rank, name, "groupId", color, size, id
            LIMIT ${PAGE_SIZE} OFFSET (SELECT ("currentPage" - 1) * ${PAGE_SIZE} FROM paging)
        )
        SELECT jsonb_build_object('total', pg.total, 'currentPage', pg."currentPage", 'totalPages', pg."totalPages",
            'items', coalesce((SELECT jsonb_agg(${itemJson(query.kind)} ORDER BY r.rank, r.name, r."groupId", r.color, r.size, r.id) FROM page_rows r), '[]'::jsonb)
        ) snapshot FROM paging pg
    `);
    normalize(row.snapshot.items);
    return row.snapshot;
}
