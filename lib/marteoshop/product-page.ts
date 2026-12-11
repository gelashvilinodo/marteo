import "server-only";
import { sql, Decimal, type Sql } from "@prisma/client-runtime-utils";
import { goodStockSql } from "@/lib/marteoshop/storefront";
import { isStockId } from "@/lib/marteoshop/draft";

type Reader = { $queryRaw<T>(statement: Sql): Promise<T> };

// price = რასაც მყიდველი იხდის (ფასდაკლებით, თუ აქვს); oldPrice = ძველი ფასი, მხოლოდ ფასდაკლებისას.
export type ShopPageSize = { id: string; size: string | null; price: string; oldPrice: string | null; stock: string };
export type ShopPageColor = { id: string; name: string; hex: string; photos: string[]; sizes: ShopPageSize[] };
export type ShopPageProduct = {
    id: string; name: string; category: string; brand: string | null; description: string;
    businessId: string; businessName: string; businessLogoUrl: string | null; businessSlug: string | null;
    // მასალის ერთეული (მაგ. „მ“); პროდუქტისთვის null — ცალი.
    unit: string | null;
    colors: ShopPageColor[];
};

/**
 * მყიდველის გვერდის პროდუქტი. null, თუ პროდუქტი არ არსებობს, დამალულია ან ყველა ვარიანტი ამოიწურა —
 * ესე იგი იგივე წესი, რაც ლენდინგზე: რაც იქ არ ჩანს, არც ამ მისამართზე იხსნება.
 */
export async function getShopProductPage(reader: Reader, id: string): Promise<ShopPageProduct | null> {
    if (!isStockId(id)) return null;
    const [row] = await reader.$queryRaw<{ product: ShopPageProduct | null }[]>(sql`
        WITH product AS (
            SELECT sp.id, sp.name, sp.category, sp.brand, sp.description, sp."businessId",
                b.name "businessName", b."logoUrl" "businessLogoUrl", b."shopSlug" "businessSlug"
            FROM "ShopProduct" sp JOIN "Business" b ON b.id = sp."businessId"
            WHERE sp.id = ${id} AND sp."hiddenAt" IS NULL
        ), stock AS MATERIALIZED (
            SELECT v.id, v."colorId", v.size, coalesce(v."discountPrice", v.price) price,
                CASE WHEN v."discountPrice" IS NOT NULL THEN v.price END "oldPrice", v.position, v."materialId", ${goodStockSql} good
            FROM "ShopProductVariant" v JOIN "ShopProduct" sp ON sp.id = v."shopProductId"
            WHERE v."shopProductId" = (SELECT id FROM product)
        )
        SELECT CASE WHEN EXISTS (SELECT 1 FROM stock WHERE good > 0) THEN jsonb_build_object(
            'id', p.id, 'name', p.name, 'category', p.category, 'brand', p.brand, 'description', p.description,
            'businessId', p."businessId", 'businessName', p."businessName", 'businessLogoUrl', p."businessLogoUrl", 'businessSlug', p."businessSlug",
            'unit', (SELECT m.unit FROM stock s JOIN "Material" m ON m.id = s."materialId" LIMIT 1),
            'colors', coalesce((SELECT jsonb_agg(jsonb_build_object(
                    'id', c.id, 'name', c.name, 'hex', c.hex,
                    'photos', coalesce((SELECT jsonb_agg(ph.url ORDER BY ph.position) FROM "ShopProductPhoto" ph WHERE ph."colorId" = c.id), '[]'::jsonb),
                    'sizes', coalesce((SELECT jsonb_agg(jsonb_build_object('id', s.id, 'size', s.size, 'price', s.price::text, 'oldPrice', s."oldPrice"::text,
                        'stock', greatest(s.good, 0)::text) ORDER BY s.position) FROM stock s WHERE s."colorId" = c.id), '[]'::jsonb)
                ) ORDER BY c.position) FROM "ShopProductColor" c WHERE c."shopProductId" = p.id), '[]'::jsonb)
        ) END product
        FROM product p
    `);
    const product = row?.product ?? null;
    if (!product) return null;
    for (const color of product.colors) {
        for (const size of color.sizes) {
            size.price = new Decimal(size.price).toFixed(2);
            size.oldPrice = size.oldPrice === null ? null : new Decimal(size.oldPrice).toFixed(2);
            size.stock = new Decimal(size.stock).toString();
        }
    }
    return product;
}
