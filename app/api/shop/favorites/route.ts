import { NextResponse } from "next/server";
import { guardMutation } from "@/lib/security/mutation-request";
import { createPrismaClient } from "@/lib/prisma";
import { shopCustomerForApi } from "@/lib/marteoshop/customer-api";
import { isStockId } from "@/lib/marteoshop/draft";
import { MAX_FAVORITES } from "@/lib/marteoshop/bag";

const noStore = { "Cache-Control": "no-store" };

/**
 * marteoShop: პროდუქტის შენახვა / მოხსნა. ბრაუზერი ღილაკს მაშინვე ცვლის და აქ სასურველ მდგომარეობას აგზავნის
 * ({ productId, favorite }), ამიტომ განმეორებითი მოთხოვნა შედეგს არ ცვლის.
 */
async function post(request: Request) {
    const { customer, denied } = await shopCustomerForApi();
    if (denied) return denied;
    const body = await request.json() as { productId?: unknown; favorite?: unknown };
    if (!isStockId(body.productId) || typeof body.favorite !== "boolean") {
        return NextResponse.json({ error: "მოთხოვნის მონაცემები არასწორია." }, { status: 400, headers: noStore });
    }
    const productId = body.productId;

    const prisma = createPrismaClient();
    try {
        if (!body.favorite) {
            await prisma.shopFavorite.deleteMany({ where: { customerId: customer.id, shopProductId: productId } });
            return NextResponse.json({ favorite: false }, { headers: noStore });
        }
        const product = await prisma.shopProduct.findFirst({ where: { id: productId, hiddenAt: null }, select: { id: true } });
        if (!product) return NextResponse.json({ error: "პროდუქტი ვერ მოიძებნა." }, { status: 404, headers: noStore });
        if (await prisma.shopFavorite.count({ where: { customerId: customer.id } }) >= MAX_FAVORITES) {
            return NextResponse.json({ error: `შენახულებში მაქსიმუმ ${MAX_FAVORITES} პროდუქტი ეტევა.` }, { status: 409, headers: noStore });
        }
        await prisma.shopFavorite.upsert({
            where: { customerId_shopProductId: { customerId: customer.id, shopProductId: productId } },
            create: { customerId: customer.id, shopProductId: productId },
            update: {},
        });
        return NextResponse.json({ favorite: true }, { headers: noStore });
    } catch (error) {
        console.error("Shop favorite error:", error);
        return NextResponse.json({ error: "შენახვა ვერ მოხერხდა." }, { status: 500, headers: noStore });
    } finally {
        await prisma.$disconnect().catch(() => undefined);
    }
}

export const POST = guardMutation(post);
