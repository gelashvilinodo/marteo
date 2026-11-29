import { validQuantity } from "./quantity";
import { isDeliveryZone, type DeliveryZone } from "./order-form";
import { Prisma } from "@/generated/prisma/client";

import { OrderValidationError } from "./order-validation-error";
export { OrderValidationError } from "./order-validation-error";

export type OrderProduct = {
    orderItemId?: string;
    source: "INVENTORY" | "MANUAL" | "MATERIAL";
    materialId: string | null;
    unit: string;
    inventoryItemId: string | null;
    condition: "GOOD" | "DEFECTIVE";
    name: string;
    imageUrl: string | null;
    description: string;
    color: string;
    size: string;
    quantity: number;
    unitPrice: Prisma.Decimal;
    unitCost: Prisma.Decimal | null;
};

export type ValidatedOrder = {
    clientRequestId: string;
    recipientPhone: string;
    recipientFirstName: string;
    recipientLastName: string;
    deliveryZone: DeliveryZone | null;
    shippingAddress: string;
    notes: string;
    /** "YYYY-MM-DD", null (დაგეგმვა მოხსნილია) ან undefined (რედაქტირებისას ველი არ მოსულა: უცვლელი რჩება). */
    scheduledShipDate: string | null | undefined;
    status: "PROCESSING" | "SHIPPED" | "COMPLETED" | "CANCELED";
    courierFee: Prisma.Decimal;
    paidAmount: Prisma.Decimal;
    paymentMethod: "CASH" | "BANK_TRANSFER" | "CARD" | "COURIER" | "UNKNOWN";
    bankName: string;
    items: OrderProduct[];
};

import { addShipDays, isValidShipDay, tbilisiToday } from "./scheduled-ship";

export const MAX_SCHEDULE_DAYS = 366;

function fail(message: string): never {
    throw new OrderValidationError(message);
}

function object(value: unknown): Record<string, unknown> {
    if (
        typeof value !== "object" ||
        value === null ||
        Array.isArray(value)
    ) {
        fail("შეკვეთის მონაცემების ფორმატი არასწორია.");
    }

    return value as Record<string, unknown>;
}

function text(value: unknown, label: string): string {
    if (value === undefined || value === null) return "";

    if (typeof value !== "string") {
        fail(`${label}: მონაცემის ფორმატი არასწორია.`);
    }

    return value.normalize("NFC").trim();
}

function deliveryZone(value: unknown): DeliveryZone | null {
    if (value === undefined || value === null || value === "") return null;
    if (!isDeliveryZone(value)) {
        fail("მიწოდების ზონა არასწორია.");
    }

    return value;
}

export function normalizeCustomerPhone(value: string): string {
    const trimmed = value.trim();

    if (!/^\+?[\d\s()-]+$/.test(trimmed)) {
        fail("ტელეფონის ნომერი არასწორია.");
    }

    let digits = trimmed.replace(/\D/g, "");

    if (digits.startsWith("00")) {
        digits = digits.slice(2);
    }

    // ადგილობრივად ჩაწერილი ქართული ნომერი.
    if (/^5\d{8}$/.test(digits)) {
        digits = `995${digits}`;
    }

    if (!/^[1-9]\d{7,14}$/.test(digits)) {
        fail("მიუთითეთ სწორი ტელეფონის ნომერი.");
    }

    return `+${digits}`;
}

function money(
    value: unknown,
    label: string,
): Prisma.Decimal {
    if (typeof value !== "string") {
        fail(`${label}: მიუთითეთ თანხა.`);
    }

    const normalized = value.trim().replace(",", ".");

    if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) {
        fail(`${label}: მიუთითეთ თანხა მაქსიმუმ ორი ათწილადით.`);
    }

    const amount = new Prisma.Decimal(normalized);

    // ბაზაში თანხის ველი Decimal(12, 2)-ია.
    if (amount.greaterThan("9999999999.99")) {
        fail(`${label}: თანხა დასაშვებ ზღვარს აღემატება.`);
    }

    return amount;
}

function scheduledShipDate(value: unknown, mode: "create" | "edit") {
    if (value === undefined) return mode === "edit" ? undefined : null;
    if (value === null || value === "") return null;
    if (typeof value !== "string" || !isValidShipDay(value)) fail("გაგზავნის თარიღი არასწორია.");
    // დიაპაზონი (ხვალიდან / დღიდან) save-order-სა და order-mutations-ში მოწმდება, სადაც ძველი მნიშვნელობა ცნობილია.
    if (value > addShipDays(tbilisiToday(), MAX_SCHEDULE_DAYS)) fail("გაგზავნის თარიღი ერთ წელზე შორს ვერ იქნება.");
    return value;
}

export function validateOrder(raw: unknown, mode: "create" | "edit" = "create"): ValidatedOrder {
    const data = object(raw);

    const clientRequestId = text(
        data.clientRequestId,
        "მოთხოვნის კოდი",
    );

    if (
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
            clientRequestId,
        )
    ) {
        fail("შეკვეთის მოთხოვნის კოდი არასწორია.");
    }

    if (
        data.status !== "PROCESSING" &&
        data.status !== "COMPLETED" &&
        !(mode === "edit" && (data.status === "SHIPPED" || data.status === "CANCELED"))
    ) {
        fail("შეკვეთის სტატუსი არასწორია.");
    }

    // დასრულება მხოლოდ სტატუსის ცვლილებით ხდება, სადაც თანხის სრული მიღება დასტურდება.
    if (mode === "create" && data.status === "COMPLETED") {
        fail("ახალი შეკვეთა დასრულებულად ვერ შეიქმნება. დაასრულეთ სტატუსის შეცვლით, თანხის მიღების დადასტურების შემდეგ.");
    }

    if (
        data.paymentMethod !== "CASH" &&
        data.paymentMethod !== "BANK_TRANSFER" &&
        data.paymentMethod !== "CARD" &&
        data.paymentMethod !== "COURIER" &&
        !(mode === "edit" && data.paymentMethod === "UNKNOWN")
    ) {
        fail("გადახდის მეთოდი არასწორია.");
    }

    if (!Array.isArray(data.items) || data.items.length === 0) {
        fail("შეკვეთაში დაამატეთ მინიმუმ ერთი პროდუქტი.");
    }

    const items: OrderProduct[] = data.items.map(
        (entry, index) => {
            const item = object(entry);
            const label = `პროდუქტი ${index + 1}`;

            if (
                item.source !== "INVENTORY" &&
                item.source !== "MANUAL" &&
                item.source !== "MATERIAL"
            ) {
                fail(`${label}: პროდუქტის წყარო არასწორია.`);
            }

            if (
                item.condition !== "GOOD" &&
                item.condition !== "DEFECTIVE"
            ) {
                fail(`${label}: პროდუქტის მდგომარეობა არასწორია.`);
            }

            if (
                typeof item.quantity !== "number" ||
                !validQuantity(item.quantity) ||
                (item.source !== "MATERIAL" && !Number.isInteger(item.quantity)) ||
                item.quantity <= 0 ||
                item.quantity > 2147483647
            ) {
                fail(`${label}: რაოდენობა უნდა იყოს დადებითი მთელი რიცხვი.`);
            }

            if(item.source === "MATERIAL" && item.condition!=="GOOD")fail("მასალის გაყიდვისას აირჩიეთ დაუზიანებელი ნაშთი.");
            const name = text(item.name, `${label}, სახელი`);

            if (!name) {
                fail(`${label}: მიუთითეთ სახელი.`);
            }

            const inventoryItemId =
                item.source === "INVENTORY"
                    ? text(item.inventoryItemId, label)
                    : null;

            if (item.source === "INVENTORY" && !inventoryItemId) {
                fail(`${label}: აირჩიეთ პროდუქტი მარაგიდან.`);
            }

            return {
                orderItemId:
                    mode === "edit"
                        ? text(item.orderItemId, `${label}, ჩანაწერის კოდი`) || undefined
                        : undefined,
                materialId: item.source === "MATERIAL" ? text(item.materialId,label) || fail(`${label}: აირჩიეთ მასალა მარაგიდან.`) : null,
                unit: item.source === "MATERIAL" ? text(item.unit,label) : "PCS",
                source: item.source,
                inventoryItemId,
                condition: item.condition,
                name,
                imageUrl:
                    item.source === "MANUAL"
                        ? text(item.imageUrl, `${label}, ფოტო`) || null
                        : null,
                description: text(item.description, label),
                color: text(item.color, label),
                size: text(item.size, label),
                quantity: item.quantity,
                unitPrice: money(
                    item.unitPrice,
                    `${label}, გასაყიდი ფასი`,
                ),
                // შენახული ღირებულება პრიორიტეტულია.
                // შეყვანილი თანხა მხოლოდ უცნობი ნაწილისთვის გამოიყენება.
                unitCost:
                    item.unitCost === undefined ||
                        item.unitCost === null ||
                        (
                            typeof item.unitCost === "string" &&
                            item.unitCost.trim() === ""
                        )
                        ? null
                        : money(
                            item.unitCost,
                            `${label}, თვითღირებულება`,
                        ),
            };
        },
    );

    const courierFee = money(
        data.courierFee,
        "კურიერის საფასური",
    );

    const paidAmount = money(
        data.paidAmount,
        "გადახდილი თანხა",
    );

    const total = items.reduce(
        (sum, item) =>
            sum.plus(item.unitPrice.mul(item.quantity).toDecimalPlaces(2)),
        courierFee,
    );

    if (mode === "create" && paidAmount.greaterThan(total)) {
        fail("გადახდილი თანხა შეკვეთის ჯამს აღემატება.");
    }

    return {
        clientRequestId: clientRequestId.toLowerCase(),
        recipientPhone: normalizeCustomerPhone(
            text(data.recipientPhone, "ტელეფონი"),
        ),
        recipientFirstName: text(
            data.recipientFirstName,
            "სახელი",
        ),
        recipientLastName: text(
            data.recipientLastName,
            "გვარი",
        ),
        deliveryZone: deliveryZone(data.deliveryZone),
        shippingAddress: text(
            data.shippingAddress,
            "მისამართი",
        ),
        notes: text(data.notes, "კომენტარი"),
        scheduledShipDate: scheduledShipDate(data.scheduledShipDate, mode),
        status: data.status,
        courierFee,
        paidAmount,
        paymentMethod: data.paymentMethod,
        bankName:
            data.paymentMethod === "BANK_TRANSFER"
                ? text(data.bankName, "ბანკი")
                : "",
        items,
    };
}