import { NextResponse } from "next/server";
import { sql } from "@prisma/client-runtime-utils";
import { guardMutation } from "@/lib/security/mutation-request";
import { createPrismaClient } from "@/lib/prisma";
import { shopCustomerForApi } from "@/lib/marteoshop/customer-api";
import { isStockId } from "@/lib/marteoshop/draft";
import { goodStockSql } from "@/lib/marteoshop/storefront";
import { MAX_CART_LINES, MAX_CART_QUANTITY } from "@/lib/marteoshop/bag";

const noStore = { "Cache-Control": "no-store" };

/**
 * marteoShop: კალათის ხაზის შეცვლა. { variantId, quantity, mode }:
 * mode "add" — რაოდენობას ემატება (ქარდიდან / პროდუქტის გვერდიდან), "set" — ზუსტად ამდენი (კალათის გვერდიდან), 0 — წაშლა.
 * რაოდენობა მარაგს ვერ გადააჭარბებს; პასუხში საბოლოო რაოდენობაა, რომ ბრაუზერი მას გაუსწორდეს.
 */
async function post(request: Request) {
    const { customer, denied } = await shopCustomerForApi();
    if (denied) return denied;
    const body = await request.json() as { variantId?: unknown; quantity?: unknown; mode?: unknown };
    const quantity = body.quantity;
    if (!isStockId(body.variantId) || (body.mode !== "add" && body.mode !== "set")
        || typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 0 || quantity > MAX_CART_QUANTITY
        || (body.mode === "add" && quantity < 1)) {
        return NextResponse.json({ error: "მოთხოვნის მონაცემები არასწორია." }, { status: 400, headers: noStore });
    }
    const variantId = body.variantId;
    const where = { customerId_variantId: { customerId: customer.id, variantId } };

    const prisma = createPrismaClient();
    try {
        if (body.mode === "set" && quantity === 0) {
            await prisma.shopCartItem.deleteMany({ where: { customerId: customer.id, variantId } });
            return NextResponse.json({ quantity: 0 }, { headers: noStore });
        }
        const [variant] = await prisma.$queryRaw<{ stock: string }[]>(sql`
            SELECT greatest(${goodStockSql}, 0)::text stock
            FROM "ShopProductVariant" v JOIN "ShopProduct" sp ON sp.id = v."shopProductId"
            WHERE v.id = ${variantId} AND sp."hiddenAt" IS NULL
        `);
        if (!variant) return NextResponse.json({ error: "პროდუქტი ვერ მოიძებნა.", quantity: 0 }, { status: 404, headers: noStore });
        const stock = Math.min(MAX_CART_QUANTITY, Math.floor(Number(variant.stock)));
        const existing = await prisma.shopCartItem.findUnique({ where, select: { quantity: true } });
        if (stock < 1) return NextResponse.json({ error: "ეს პროდუქტი მარაგში აღარ არის.", quantity: existing?.quantity ?? 0 }, { status: 409, headers: noStore });
        if (!existing && await prisma.shopCartItem.count({ where: { customerId: customer.id } }) >= MAX_CART_LINES) {
            return NextResponse.json({ error: `კალათაში მაქსიმუმ ${MAX_CART_LINES} სხვადასხვა პროდუქტი ეტევა.`, quantity: 0 }, { status: 409, headers: noStore });
        }
        const wanted = body.mode === "add" ? (existing?.quantity ?? 0) + quantity : quantity;
        const next = Math.min(wanted, stock);
        await prisma.shopCartItem.upsert({ where, create: { customerId: customer.id, variantId, quantity: next }, update: { quantity: next } });
        return NextResponse.json({ quantity: next, limited: next < wanted }, { headers: noStore });
    } catch (error) {
        console.error("Shop cart error:", error);
        return NextResponse.json({ error: "კალათის შენახვა ვერ მოხერხდა." }, { status: 500, headers: noStore });
    } finally {
        await prisma.$disconnect().catch(() => undefined);
    }
}

export const POST = guardMutation(post);
