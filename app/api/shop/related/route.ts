import { NextResponse } from "next/server";
import { sql } from "@prisma/client-runtime-utils";
import { createPgReader } from "@/lib/database/pg-reader";
import { shopPreviewHidden } from "@/lib/marteoshop/customer-auth";
import { isStockId } from "@/lib/marteoshop/draft";
import { getStorefront } from "@/lib/marteoshop/storefront";

// ქვედა ზოლებში მაქსიმუმ ამდენი პროდუქტი: შეთავაზებისთვის საკმარისია, უსასრულოდ არ სქროლავს.
const RELATED_LIMIT = 10;

/**
 * პროდუქტის გვერდის ქვედა ზოლები, რომლებიც მხოლოდ მაშინ იტვირთება, როცა მომხმარებელი მათამდე ჩამოვა:
 * - kind=shop — ამავე მაღაზიის სხვა პროდუქტები;
 * - kind=similar — სხვა მაღაზიების პროდუქტები იმავე კატეგორიიდან (ჯერ იგივე ქვეკატეგორია, მერე დანარჩენი ჯგუფი).
 */
export async function GET(request: Request) {
    const hidden = await shopPreviewHidden();
    if (hidden) return hidden;

    const url = new URL(request.url);
    const productId = url.searchParams.get("product");
    const kind = url.searchParams.get("kind");
    if (!isStockId(productId) || (kind !== "shop" && kind !== "similar")) {
        return NextResponse.json({ error: "მოთხოვნის მონაცემები არასწორია." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    }

    const reader = createPgReader();
    try {
        const [product] = await reader.$queryRaw<{ businessId: string; category: string }[]>(sql`
            SELECT "businessId", category FROM "ShopProduct" WHERE id = ${productId} AND "hiddenAt" IS NULL
        `);
        if (!product) return NextResponse.json({ items: [] }, { headers: { "Cache-Control": "private, max-age=60" } });

        const data = kind === "shop"
            ? await getStorefront(reader, { category: "", q: "", page: 1, businessId: product.businessId, excludeProductId: productId, limit: RELATED_LIMIT })
            : await getStorefront(reader, {
                category: product.category.split("/")[0], q: "", page: 1,
                excludeBusinessId: product.businessId, preferCategory: product.category, limit: RELATED_LIMIT,
            });
        return NextResponse.json({ items: data.items }, { headers: { "Cache-Control": "private, max-age=60" } });
    } finally {
        await reader.$disconnect();
    }
}
