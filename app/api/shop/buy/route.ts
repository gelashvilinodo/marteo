import { NextResponse } from "next/server";
import { guardMutation } from "@/lib/security/mutation-request";
import { shopCustomerForApi } from "@/lib/marteoshop/customer-api";
import { createShopPurchase, parseShopPurchase, ShopPurchaseError } from "@/lib/marteoshop/purchase";

const noStore = { "Cache-Control": "no-store" };

/**
 * marteoShop: ყიდვა (ახლა მხოლოდ სატესტო — თანხა არ ჩამოიჭრება). თითო მაღაზიას მართეოში შეკვეთა ექმნება.
 * { requestId, source: "cart" | "direct", items: [{ variantId, quantity }], buyer, expectedTotal } → { id } (ShopOrder).
 * refresh: true — ფასი / მარაგი / მიწოდება შეიცვალა, გვერდი თავიდან უნდა ჩაიტვირთოს.
 */
async function post(request: Request) {
    const { customer, denied } = await shopCustomerForApi();
    if (denied) return denied;
    try {
        const input = parseShopPurchase(await request.json().catch(() => null));
        const result = await createShopPurchase(customer.id, input);
        return NextResponse.json(result, { status: result.alreadySaved ? 200 : 201, headers: noStore });
    } catch (error) {
        if (error instanceof ShopPurchaseError) return NextResponse.json({ error: error.message, refresh: error.refresh }, { status: error.status, headers: noStore });
        console.error("Shop purchase error:", error);
        return NextResponse.json({ error: "ყიდვა ვერ მოხერხდა. სცადეთ ხელახლა." }, { status: 500, headers: noStore });
    }
}

export const POST = guardMutation(post);
