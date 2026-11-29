import { Decimal } from "@prisma/client-runtime-utils";
import type { createPgReader } from "@/lib/database/pg-reader";
import type { OrderInvoiceData } from "./invoice-types";
import { isInvoicePaper } from "./invoice-paper";
import { isInvoiceType } from "./invoice-type";

type InvoiceOrderRow = {
    id: string;
    number: number | null;
    createdAt: Date;
    status: OrderInvoiceData["status"];
    paymentStatus: OrderInvoiceData["paymentStatus"];
    recipientFirstName: string | null;
    recipientLastName: string | null;
    recipientPhone: string;
    shippingAddress: string | null;
    notes: string | null;
    courierFee: string;
    stockReturnedAt: Date | null;
    fulfillmentCycle: number;
    publicAccessToken: string | null;
    invoiceVersion: number;
    lastPrintedInvoiceVersion: number | null;
    invoicePrintedAt: Date | null;
    invoiceType: string | null;
    business: OrderInvoiceData["business"];
    defaultPaper: string;
    items: Array<{
        id: string;
        name: string;
        imageUrl: string | null;
        color: string | null;
        size: string | null;
        condition: OrderInvoiceData["items"][number]["condition"];
        quantity: number;
        unit:string;
        unitPrice: string;
    }>;
    returns: Array<{
        fulfillmentCycle: number;
        items: Array<{ orderItemId: string; quantity: number }>;
    }>;
    paidAmount: string;
};

// One database snapshot and round trip. Monetary values remain decimal strings.
export async function getInvoiceOrders(
    client: Pick<ReturnType<typeof createPgReader>, "$queryRaw">,
    businessId: string,
    orderIds: string[],
) {
    const rows = await client.$queryRaw<InvoiceOrderRow[]>`
        SELECT
            o.id, o."number", o."createdAt", o."status"::text AS "status",
            o."paymentStatus"::text AS "paymentStatus",
            o."recipientFirstName", o."recipientLastName", o."recipientPhone",
            o."shippingAddress", o."notes", o."courierFee"::text AS "courierFee",
            o."stockReturnedAt", o."fulfillmentCycle", o."publicAccessToken",
            o."invoiceVersion", o."lastPrintedInvoiceVersion", o."invoicePrintedAt",
            -- დაბეჭდვამდე ტიპი ბიზნესის მიმდინარე პარამეტრიდან მოდის.
            COALESCE(o."invoiceType", b."invoiceType") AS "invoiceType",
            jsonb_build_object(
                'name', b."name", 'logoUrl', b."logoUrl",
                'phone', CASE b."invoicePhoneMode"
                    WHEN 'OFF' THEN NULL
                    WHEN 'CUSTOM' THEN b."invoicePhone"
                    -- რეგისტრაციის ნომერი: ბიზნესის პირველი აქტიური მფლობელის ანგარიშიდან.
                    ELSE (
                        SELECT u."phone" FROM "BusinessMembership" m
                        JOIN "User" u ON u."id" = m."userId"
                        WHERE m."businessId" = b."id" AND m."role" = 'OWNER' AND m."status" = 'ACTIVE'
                        ORDER BY m."createdAt", m."userId" LIMIT 1
                    )
                END,
                'email', b."email", 'address', b."address"
            ) AS "business",
            b."invoicePaper" AS "defaultPaper",
            COALESCE((
                SELECT jsonb_agg(jsonb_build_object(
                    'id', i."id", 'name', i."name",
                    'imageUrl', i."imageUrl", 'color', i."color",
                    'size', i."size", 'condition', i."condition",
                    'quantity', i."quantity", 'unit',i.unit, 'unitPrice', i."unitPrice"::text
                ) ORDER BY i."createdAt", i."id")
                FROM "OrderItem" i
                WHERE i."orderId" = o."id" AND i."isActive" = true
            ), '[]'::jsonb) AS "items",
            COALESCE((
                SELECT jsonb_agg(jsonb_build_object(
                    'fulfillmentCycle', r."fulfillmentCycle",
                    'items', COALESCE((
                        SELECT jsonb_agg(jsonb_build_object(
                            'orderItemId', ri."orderItemId", 'quantity', ri."quantity"
                        ))
                        FROM "OrderReturnItem" ri WHERE ri."returnId" = r."id"
                    ), '[]'::jsonb)
                ))
                FROM "OrderReturn" r
                WHERE r."orderId" = o."id" AND r."status" = 'RECEIVED'
                    AND r."fulfillmentCycle" = o."fulfillmentCycle"
            ), '[]'::jsonb) AS "returns",
            COALESCE((
                SELECT SUM(p."amount") FROM "OrderPayment" p
                WHERE p."orderId" = o."id"
            ), 0)::text AS "paidAmount"
        FROM "Order" o
        JOIN "Business" b ON b."id" = o."businessId"
        WHERE o."id" = ANY(${orderIds}::text[]) AND o."businessId" = ${businessId}
            AND o."deletedAt" IS NULL
    `;

    return rows.map(({ id, ...row }) => ({
        id,
        order: {
            ...row,
            invoiceType: isInvoiceType(row.invoiceType) ? row.invoiceType : "PRICED" as const,
            defaultPaper: isInvoicePaper(row.defaultPaper) ? row.defaultPaper : "a4" as const,
            courierFee: new Decimal(row.courierFee),
            paidAmount: new Decimal(row.paidAmount),
            items: row.items.map(item => ({ ...item, unitPrice: new Decimal(item.unitPrice) })),
        },
    }));
}

export async function getInvoiceOrder(
    client: Pick<ReturnType<typeof createPgReader>, "$queryRaw">,
    businessId: string,
    orderId: string,
) {
    const rows = await getInvoiceOrders(client, businessId, [orderId]);
    return rows[0]?.order ?? null;
}
