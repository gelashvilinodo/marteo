import "server-only";
import { Prisma } from "@/generated/prisma/client";
// raw SQL: იგივე sql, რაც goodStockSql-ს (generated Prisma.sql სხვა კლასია და მის შიგნით ჩასმას ვერ ცნობს).
import { sql, join, type Sql } from "@prisma/client-runtime-utils";
import { createPrismaClient } from "@/lib/prisma";
import { goodStockSql } from "@/lib/marteoshop/storefront";
import { MAX_CART_LINES, MAX_CART_QUANTITY } from "@/lib/marteoshop/bag";
import { isShopDeliveryZone, quoteShopDelivery, type ShopDeliveryZone } from "@/lib/marteoshop/delivery";
import { isStockId } from "@/lib/marteoshop/draft";
import { OrderValidationError, normalizeCustomerPhone, type OrderProduct, type ValidatedOrder } from "@/lib/orders/validate-order";
import { resolveOrderCustomer, createOrderItems } from "@/lib/orders/order-stock";
import { paymentState } from "@/lib/orders/order-rules";
import { createPublicOrderToken } from "@/lib/orders/create-public-order-token";
import { assertOrderAllowed, PlanLimitError } from "@/lib/subscription/limits";
import { queueNoticeChannels } from "@/lib/subscription/notices";
import { runInBackground } from "@/lib/push/web-push";
import { notifySellersOfShopOrder } from "@/lib/marteoshop/seller-notify";
import { queueShopPlacedEmail } from "@/lib/marteoshop/buyer-email";

/**
 * გადახდის რეჟიმი. ახლა მხოლოდ სატესტოა: თანხა არ ჩამოიჭრება, შეკვეთა მაშინვე გადახდილად ითვლება
 * და იგივე გზას გადის, რასაც რეალური გადახდის შემდეგ გაივლის. რეალური (BOG) გადახდა აქ დაემატება — მხოლოდ ნოდოს თანხმობით.
 */
export const SHOP_PAYMENT_MODE: "test" | "live" = "test";

export const SHOP_BUYER_LIMITS = { firstName: 60, lastName: 60, phone: 20, address: 300, comment: 500 } as const;

export type ShopPurchaseInput = {
    requestId: string;
    source: "cart" | "direct";
    items: Array<{ variantId: string; quantity: number }>;
    buyer: { firstName: string; lastName: string; phone: string; zone: ShopDeliveryZone; address: string; comment: string };
    /** ჯამი, რომელიც მყიდველმა ეკრანზე ნახა. სერვერის ჯამი თუ განსხვავდება (ფასი / მიწოდება შეიცვალა) — ყიდვა არ ხდება. */
    expectedTotal: string;
};

/** ShopOrder.items-ის ერთი ხაზი (მყიდველის ასლი). */
export type ShopOrderItem = {
    businessId: string; variantId: string; productId: string; productName: string;
    color: string; size: string | null; quantity: number; price: string; photoUrl: string | null;
    /** მასალის ერთეული (KG, M…); null — ცალი. */
    unit: string | null;
};

/** ყიდვის შეცდომა მყიდველისთვის. refresh — გვერდი თავიდან უნდა ჩაიტვირთოს (ფასი / მარაგი შეიცვალა). */
export class ShopPurchaseError extends Error {
    constructor(message: string, public status = 400, public refresh = false) { super(message); }
}

function fail(message: string, status = 400, refresh = false): never { throw new ShopPurchaseError(message, status, refresh); }

function text(value: unknown, max: number, label: string, required = true) {
    if (value !== undefined && value !== null && typeof value !== "string") fail("მოთხოვნის მონაცემები არასწორია.");
    const result = (value ?? "").toString().normalize("NFC").trim();
    if (required && !result) fail(`მიუთითეთ ${label}.`);
    if (result.length > max) fail(`${label}: ტექსტი ძალიან გრძელია.`);
    return result;
}

/** ბრაუზერიდან მოსული მონაცემების შემოწმება. ფასს და მარაგს აქ არ ვენდობით — ის ბაზიდან ითვლება. */
export function parseShopPurchase(raw: unknown): ShopPurchaseInput {
    if (typeof raw !== "object" || raw === null) fail("მოთხოვნის მონაცემები არასწორია.");
    const body = raw as Record<string, unknown>;
    const buyer = (typeof body.buyer === "object" && body.buyer !== null ? body.buyer : {}) as Record<string, unknown>;
    if (typeof body.requestId !== "string" || !/^[A-Za-z0-9-]{16,64}$/.test(body.requestId)) fail("მოთხოვნის მონაცემები არასწორია.");
    if (body.source !== "cart" && body.source !== "direct") fail("მოთხოვნის მონაცემები არასწორია.");
    if (!Array.isArray(body.items) || !body.items.length || body.items.length > MAX_CART_LINES) fail("საყიდელი არაფერია.");
    const seen = new Set<string>();
    const items = (body.items as unknown[]).map(item => {
        const { variantId, quantity } = (item ?? {}) as Record<string, unknown>;
        if (!isStockId(variantId) || seen.has(variantId) || typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_CART_QUANTITY) {
            fail("მოთხოვნის მონაცემები არასწორია.");
        }
        seen.add(variantId as string);
        return { variantId: variantId as string, quantity: quantity as number };
    });
    if (!isShopDeliveryZone(buyer.zone)) fail("აირჩიეთ ქალაქი.");
    let phone = text(buyer.phone, SHOP_BUYER_LIMITS.phone, "ტელეფონი");
    try { phone = normalizeCustomerPhone(phone); } catch { fail("მიუთითეთ სწორი ტელეფონის ნომერი."); }
    if (typeof body.expectedTotal !== "string" || !/^\d{1,10}(\.\d{1,2})?$/.test(body.expectedTotal)) fail("მოთხოვნის მონაცემები არასწორია.");
    return {
        requestId: body.requestId as string, source: body.source as "cart" | "direct", items,
        buyer: {
            firstName: text(buyer.firstName, SHOP_BUYER_LIMITS.firstName, "სახელი"),
            lastName: text(buyer.lastName, SHOP_BUYER_LIMITS.lastName, "გვარი"),
            phone, zone: buyer.zone as ShopDeliveryZone,
            address: text(buyer.address, SHOP_BUYER_LIMITS.address, "მისამართი"),
            comment: text(buyer.comment, SHOP_BUYER_LIMITS.comment, "კომენტარი", false),
        },
        expectedTotal: body.expectedTotal as string,
    };
}

type VariantRow = {
    id: string; businessId: string; businessName: string; productId: string; productName: string; hidden: boolean; stock: string;
    color: string; size: string | null; photoUrl: string | null; unit: string | null;
    price: string; inventoryItemId: string | null; materialId: string | null;
    stockName: string | null; stockColor: string | null; stockSize: string | null;
    freeFrom: string | null; rates: Record<string, string>;
};

/**
 * სატესტო ყიდვა: ერთ ტრანზაქციაში თითო მაღაზიას მართეოში იქმნება შეკვეთა (გადახდილი, მიწოდება = კურიერის საფასური),
 * მარაგი ჩამოიწერება ჩვეულებრივი შეკვეთის წესით, კალათიდან ნაყიდი ამოიშლება. რომელიმე მაღაზიაზე შეცდომა — არაფერი იქმნება.
 * იგივე requestId მეორედ — იგივე ყიდვა ბრუნდება (ორმაგი დაჭერა ორ შეკვეთას არ ქმნის).
 */
export async function createShopPurchase(customerId: string, input: ShopPurchaseInput): Promise<{ id: string; alreadySaved: boolean }> {
    if (SHOP_PAYMENT_MODE !== "test") fail("გადახდა ჯერ არ არის ჩართული.", 503);
    const prisma = createPrismaClient();
    const notices: string[] = [];
    try {
        const result = await prisma.$transaction(tx => runShopPurchase(tx, customerId, input, notices), { maxWait: 10000, timeout: 60000 });
        for (const businessId of notices) void queueNoticeChannels(businessId);
        // გამყიდველებს შეტყობინება + პუში ფონურად (საკუთარი კავშირით — ეს კავშირი ქვემოთ იხურება).
        if (!result.alreadySaved) {
            const notifyClient = createPrismaClient();
            void runInBackground(notifySellersOfShopOrder(notifyClient, result.id).finally(() => notifyClient.$disconnect().catch(() => undefined)));
            void queueShopPlacedEmail(result.id);
        }
        return result;
    } catch (error) {
        if (error instanceof OrderValidationError) throw new ShopPurchaseError(error.message, error.status === 409 ? 409 : 400, error.status === 409);
        // ერთდროული იგივე requestId: მეორე ტრანზაქცია უნიკალურობაზე ვარდება — პირველის შედეგი ბრუნდება.
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            const existing = await prisma.shopOrder.findUnique({ where: { customerId_clientRequestId: { customerId, clientRequestId: input.requestId } }, select: { id: true } });
            if (existing) return { id: existing.id, alreadySaved: true };
        }
        throw error;
    } finally {
        await prisma.$disconnect().catch(() => undefined);
    }
}

/** ყიდვის ტრანზაქციის შიგთავსი (ცალკეა, რომ შემოწმებისას უკან დაბრუნებად ტრანზაქციაში გაეშვას). notices — ლიმიტის შეტყობინების მაღაზიები. */
export async function runShopPurchase(tx: Prisma.TransactionClient, customerId: string, input: ShopPurchaseInput, notices: string[]): Promise<{ id: string; alreadySaved: boolean }> {
        const existing = await tx.shopOrder.findUnique({ where: { customerId_clientRequestId: { customerId, clientRequestId: input.requestId } }, select: { id: true } });
        if (existing) return { id: existing.id, alreadySaved: true };

        const ids = input.items.map(item => item.variantId);
        // მაღაზიები ჯერ იკეტება (იმავე რიგით, რითაც მართეოს შეკვეთის შენახვა), მერე მარაგი ითვლება — ერთდროული ყიდვა ერთსა და იმავე ცალს ვერ გაყიდის.
        const businessIds = (await tx.$queryRaw<Array<{ businessId: string }>>(sql`
            SELECT DISTINCT sp."businessId" FROM "ShopProductVariant" v JOIN "ShopProduct" sp ON sp.id = v."shopProductId"
            WHERE v.id IN (${join(ids)})
        `)).map(row => row.businessId).sort();
        if (businessIds.length) await tx.$queryRaw(sql`SELECT id FROM "Business" WHERE id IN (${join(businessIds)}) ORDER BY id FOR UPDATE`);

        const rows = await tx.$queryRaw<VariantRow[]>(sql`
            SELECT v.id, sp."businessId", b.name "businessName", sp.id "productId", sp.name "productName", sp."hiddenAt" IS NOT NULL hidden,
                c.name color, v.size, (SELECT ph.url FROM "ShopProductPhoto" ph WHERE ph."colorId" = c.id ORDER BY ph.position LIMIT 1) "photoUrl",
                greatest(${goodStockSql}, 0)::text stock, coalesce(v."discountPrice", v.price)::text price,
                v."inventoryItemId", v."materialId",
                coalesce(p.name, m.name) "stockName", coalesce(ii.color, m.color) "stockColor", coalesce(ii.size, m.size) "stockSize", m.unit,
                b."shopFreeDeliveryFrom"::text "freeFrom",
                coalesce((SELECT jsonb_object_agg(r.zone::text, r.price::text) FROM "ShopDeliveryRate" r WHERE r."businessId" = b.id), '{}'::jsonb) rates
            FROM "ShopProductVariant" v
            JOIN "ShopProduct" sp ON sp.id = v."shopProductId"
            JOIN "ShopProductColor" c ON c.id = v."colorId"
            JOIN "Business" b ON b.id = sp."businessId"
            LEFT JOIN "InventoryItem" ii ON ii.id = v."inventoryItemId"
            LEFT JOIN "Product" p ON p.id = ii."productId"
            LEFT JOIN "Material" m ON m.id = v."materialId"
            WHERE v.id IN (${join(ids)})
        `);
        const byId = new Map(rows.map(row => [row.id, row]));

        // მაღაზიებად დაყოფა + მარაგის და ფასის შემოწმება.
        const shops = new Map<string, { row: VariantRow; lines: Array<{ row: VariantRow; quantity: number }>; subtotal: Prisma.Decimal; fee: Prisma.Decimal }>();
        for (const item of input.items) {
            const row = byId.get(item.variantId);
            if (!row || row.hidden) fail("ერთ-ერთი პროდუქტი აღარ იყიდება. გვერდი განახლდა.", 409, true);
            if (Math.floor(Number(row.stock)) < item.quantity) fail(`${row.productName}: მარაგში საკმარისი რაოდენობა აღარ არის. გვერდი განახლდა.`, 409, true);
            const shop = shops.get(row.businessId) ?? { row, lines: [], subtotal: new Prisma.Decimal(0), fee: new Prisma.Decimal(0) };
            shop.lines.push({ row, quantity: item.quantity });
            shop.subtotal = shop.subtotal.plus(new Prisma.Decimal(row.price).mul(item.quantity));
            shops.set(row.businessId, shop);
        }
        let total = new Prisma.Decimal(0);
        for (const shop of shops.values()) {
            const quote = quoteShopDelivery({ freeFrom: shop.row.freeFrom, rates: shop.row.rates }, input.buyer.zone, shop.subtotal.toNumber());
            if (quote.kind !== "paid" && quote.kind !== "free") fail(`${shop.row.businessName}: არჩეულ ქალაქში ვერ აგზავნის.`, 409, true);
            shop.fee = quote.kind === "paid" ? new Prisma.Decimal(shop.row.rates[input.buyer.zone]) : new Prisma.Decimal(0);
            total = total.plus(shop.subtotal).plus(shop.fee);
        }
        if (!total.equals(new Prisma.Decimal(input.expectedTotal))) fail("ფასი ან მიწოდება შეიცვალა. გვერდი განახლდა — გადახედეთ ჯამს.", 409, true);

        const { buyer } = input;
        const shopOrder = await tx.shopOrder.create({
            data: {
                customerId, clientRequestId: input.requestId, firstName: buyer.firstName, lastName: buyer.lastName, phone: buyer.phone,
                zone: buyer.zone, address: buyer.address, comment: buyer.comment || null, total, test: SHOP_PAYMENT_MODE === "test",
                items: input.items.map(({ variantId, quantity }) => {
                    const row = byId.get(variantId)!;
                    return { businessId: row.businessId, variantId, productId: row.productId, productName: row.productName, color: row.color, size: row.size, quantity, price: new Prisma.Decimal(row.price).toFixed(2), photoUrl: row.photoUrl, unit: row.unit } satisfies ShopOrderItem;
                }),
            },
            select: { id: true },
        });

        for (const businessId of businessIds) {
            const shop = shops.get(businessId);
            if (!shop) continue;
            const items: OrderProduct[] = shop.lines.map(({ row, quantity }) => ({
                source: row.materialId ? "MATERIAL" : "INVENTORY",
                inventoryItemId: row.inventoryItemId, materialId: row.materialId, unit: "PCS",
                condition: "GOOD", name: row.stockName ?? row.productName, imageUrl: null, description: "",
                color: row.stockColor ?? "", size: row.stockSize ?? "",
                quantity, unitPrice: new Prisma.Decimal(row.price), unitCost: null,
            }));
            // გეგმის ლიმიტი: მაღაზიის შეკვეთაც ჩვეულებრივ შეკვეთად ითვლება.
            try {
                if (await assertOrderAllowed(tx, businessId, items)) notices.push(businessId);
            } catch (error) {
                if (error instanceof PlanLimitError) fail(`${shop.row.businessName}: მაღაზია ახლა შეკვეთებს ვერ იღებს.`, 409);
                throw error;
            }
            const inventoryIds = [...new Set(items.flatMap(item => item.inventoryItemId ? [item.inventoryItemId] : []))].sort();
            if (inventoryIds.length) await tx.$queryRaw(sql`SELECT id FROM "InventoryItem" WHERE "businessId" = ${businessId} AND id IN (${join(inventoryIds)}) ORDER BY id FOR UPDATE`);

            const data: ValidatedOrder = {
                clientRequestId: `shop:${shopOrder.id}`, recipientPhone: buyer.phone, recipientFirstName: buyer.firstName,
                recipientLastName: buyer.lastName, deliveryZone: buyer.zone, shippingAddress: buyer.address, notes: buyer.comment,
                scheduledShipDate: null, status: "PROCESSING", courierFee: shop.fee, paidAmount: shop.subtotal.plus(shop.fee),
                paymentMethod: "CARD", bankName: "", items,
            };
            const customer = await resolveOrderCustomer(tx, businessId, data);
            const business = await tx.business.update({ where: { id: businessId }, data: { nextOrderNumber: { increment: 1 } }, select: { nextOrderNumber: true } });
            const order = await tx.order.create({
                data: {
                    businessId, customerId: customer.id, number: business.nextOrderNumber, clientRequestId: data.clientRequestId,
                    publicAccessToken: createPublicOrderToken(), shopOrderId: shopOrder.id,
                    recipientPhone: data.recipientPhone, recipientFirstName: data.recipientFirstName, recipientLastName: data.recipientLastName,
                    deliveryZone: data.deliveryZone, shippingAddress: data.shippingAddress, notes: data.notes || null,
                    status: "PROCESSING", paymentStatus: paymentState(data.paidAmount, data.paidAmount, data.courierFee), courierFee: data.courierFee,
                },
                select: { id: true },
            });
            await createOrderItems(tx, businessId, order.id, items);
            await tx.orderPayment.create({ data: { orderId: order.id, amount: data.paidAmount, method: "CARD" } });
        }

        // კალათიდან ყიდვა: ნაყიდი ხაზები კალათიდან ქრება. პირდაპირი ყიდვა კალათას არ ეხება.
        if (input.source === "cart") await tx.shopCartItem.deleteMany({ where: { customerId, variantId: { in: ids } } });
        return { id: shopOrder.id, alreadySaved: false };
}

/** ბოლო ყიდვის მონაცემები — ყიდვის გვერდზე ველები ამით ივსება („დამახსოვრებული მისამართი“). ტელეფონი ადგილობრივი ფორმით. */
export async function getLastShopBuyer(reader: { $queryRaw<T>(statement: Sql): Promise<T> }, customerId: string) {
    const [row] = await reader.$queryRaw<Array<{ firstName: string; lastName: string; phone: string; zone: string; address: string }>>(sql`
        SELECT "firstName", "lastName", phone, zone::text zone, address FROM "ShopOrder"
        WHERE "customerId" = ${customerId} ORDER BY "createdAt" DESC LIMIT 1
    `);
    if (!row) return null;
    return { ...row, phone: row.phone.replace(/^\+995(5\d{8})$/, "$1"), zone: isShopDeliveryZone(row.zone) ? row.zone : null };
}

/** „შეკვეთა მიღებულია“ გვერდისთვის: ყიდვა + თითო მაღაზიის მართეოს შეკვეთის ნომერი და მიწოდება. მხოლოდ თავის ყიდვას ხედავს. */
export type ShopOrderSummary = {
    id: string; createdAt: Date; test: boolean; total: string;
    firstName: string; lastName: string; phone: string; zone: string; address: string; comment: string | null;
    items: ShopOrderItem[];
    /** state: waiting — მაღაზიას ჯერ არ დაუდასტურებია; confirmed — დაადასტურა; canceled — გააუქმა (ან შეკვეთა წაიშალა). */
    shops: Array<{ businessId: string; name: string; logoUrl: string | null; slug: string | null; number: number | null; courierFee: string; state: "waiting" | "confirmed" | "canceled" }>;
};

/** shop-ების მდგომარეობიდან ერთი საერთო: სანამ ერთი მაინც ელოდება — waiting; ყველა გაუქმდა — canceled; სხვა შემთხვევაში confirmed. */
export function shopPurchaseState(shops: Array<{ state: "waiting" | "confirmed" | "canceled" }>): "waiting" | "confirmed" | "canceled" {
    if (shops.some(shop => shop.state === "waiting")) return "waiting";
    if (shops.length > 0 && shops.every(shop => shop.state === "canceled")) return "canceled";
    return "confirmed";
}

export type ShopOrderListEntry = {
    id: string; createdAt: Date; test: boolean; total: string;
    items: Array<Pick<ShopOrderItem, "productName" | "photoUrl" | "quantity">>;
    shops: Array<{ name: string; state: "waiting" | "confirmed" | "canceled" }>;
};

/** მყიდველის ყიდვები, ახალი — პირველი (ბოლო 100). თითოეულზე პროდუქტების ფოტოები და მაღაზიების მდგომარეობა. */
export async function getShopOrderList(reader: { $queryRaw<T>(statement: Sql): Promise<T> }, customerId: string): Promise<ShopOrderListEntry[]> {
    return reader.$queryRaw<ShopOrderListEntry[]>(sql`
        SELECT so.id, so."createdAt", so.test, so.total::text total,
            coalesce((SELECT jsonb_agg(jsonb_build_object('productName', i->>'productName', 'photoUrl', i->'photoUrl', 'quantity', (i->>'quantity')::numeric))
                FROM jsonb_array_elements(so.items) i), '[]'::jsonb) items,
            coalesce((SELECT jsonb_agg(jsonb_build_object('name', b.name,
                    'state', CASE WHEN o."deletedAt" IS NOT NULL OR o.status IN ('CANCELED', 'RETURNED') THEN 'canceled'
                        WHEN o."shopConfirmedAt" IS NOT NULL THEN 'confirmed' ELSE 'waiting' END) ORDER BY b.name)
                FROM "Order" o JOIN "Business" b ON b.id = o."businessId" WHERE o."shopOrderId" = so.id), '[]'::jsonb) shops
        FROM "ShopOrder" so WHERE so."customerId" = ${customerId}
        ORDER BY so."createdAt" DESC LIMIT 100
    `);
}

export async function getShopOrderSummary(reader: { $queryRaw<T>(statement: Sql): Promise<T> }, customerId: string, id: string): Promise<ShopOrderSummary | null> {
    const [row] = await reader.$queryRaw<ShopOrderSummary[]>(sql`
        SELECT so.id, so."createdAt", so.test, so.total::text total, so."firstName", so."lastName", so.phone, so.zone::text zone, so.address, so.comment, so.items,
            coalesce((SELECT jsonb_agg(jsonb_build_object('businessId', b.id, 'name', b.name, 'logoUrl', b."logoUrl", 'slug', b."shopSlug",
                    'number', o.number, 'courierFee', o."courierFee"::text,
                    'state', CASE WHEN o."deletedAt" IS NOT NULL OR o.status IN ('CANCELED', 'RETURNED') THEN 'canceled'
                        WHEN o."shopConfirmedAt" IS NOT NULL THEN 'confirmed' ELSE 'waiting' END) ORDER BY b.name)
                FROM "Order" o JOIN "Business" b ON b.id = o."businessId" WHERE o."shopOrderId" = so.id), '[]'::jsonb) shops
        FROM "ShopOrder" so WHERE so.id = ${id} AND so."customerId" = ${customerId}
    `);
    return row ?? null;
}
