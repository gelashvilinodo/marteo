import { DELIVERY_ZONES, type DeliveryZone } from "@/lib/orders/order-form";

// marteoShop-ის მაღაზიის მიწოდება: ფასი ადგილების მიხედვით + „უფასო მიწოდება X ₾-დან“.
// ფორმაც და სერვერიც ამ ფაილით ამოწმებს. ფასები ტექსტად მოდის ფორმიდან ("5", "5.50", "").

// იგივე სია, რაც Marteo-ს შეკვეთაში, სოხუმის გარეშე (იქ მიწოდება შეუძლებელია). „რეგიონი“ = ყველა სხვა ადგილი.
export const SHOP_DELIVERY_ZONES = DELIVERY_ZONES.filter(zone => zone.value !== "SOKHUMI");
export type ShopDeliveryZone = Exclude<DeliveryZone, "SOKHUMI">;

export const MAX_DELIVERY_PRICE = 10_000;

/** rates: ადგილი → ფასი ("" — იქ არ აწვდის, "0" — უფასოა). freeFrom: "" — უფასო მიწოდების ზღვარი არ აქვს. */
export type ShopDelivery = { rates: Record<ShopDeliveryZone, string>; freeFrom: string };
export type ShopDeliveryErrors = Partial<Record<ShopDeliveryZone | "freeFrom", string>>;

export function emptyShopDelivery(): ShopDelivery {
    return { rates: Object.fromEntries(SHOP_DELIVERY_ZONES.map(zone => [zone.value, ""])) as Record<ShopDeliveryZone, string>, freeFrom: "" };
}

const isZone = (value: unknown): value is ShopDeliveryZone => SHOP_DELIVERY_ZONES.some(zone => zone.value === value);

/** "5,5" → "5.5"; ჰარები იჭრება. */
const clean = (value: string) => value.trim().replace(",", ".");
const money = /^\d{1,5}(\.\d{1,2})?$/;

/** ფორმისთვისაც და სერვერისთვისაც: შეცდომები ველების მიხედვით (ცარიელი ველი ყოველთვის მისაღებია). */
export function validateShopDelivery(delivery: ShopDelivery): ShopDeliveryErrors {
    const errors: ShopDeliveryErrors = {};
    for (const zone of SHOP_DELIVERY_ZONES) {
        const value = clean(delivery.rates[zone.value]);
        if (!value) continue;
        if (!money.test(value) || Number(value) > MAX_DELIVERY_PRICE) errors[zone.value] = "ფასი არასწორია.";
    }
    const freeFrom = clean(delivery.freeFrom);
    if (freeFrom && (!money.test(freeFrom) || Number(freeFrom) <= 0 || Number(freeFrom) > 1_000_000)) errors.freeFrom = "თანხა არასწორია.";
    return errors;
}

/** შესანახად: მხოლოდ შევსებული ადგილები; ზღვარი — null, თუ ცარიელია. */
export function shopDeliveryToData(delivery: ShopDelivery) {
    const rates = SHOP_DELIVERY_ZONES.flatMap(zone => {
        const value = clean(delivery.rates[zone.value]);
        return value ? [{ zone: zone.value as ShopDeliveryZone, price: Number(value).toFixed(2) }] : [];
    });
    const freeFrom = clean(delivery.freeFrom);
    return { rates, freeFrom: freeFrom ? Number(freeFrom).toFixed(2) : null };
}

/** ბაზიდან ფორმისთვის: "5.00" → "5", "5.50" → "5.5". */
export function shopDeliveryFromData(rates: Array<{ zone: string; price: { toString(): string } }>, freeFrom: { toString(): string } | null): ShopDelivery {
    const delivery = emptyShopDelivery();
    for (const rate of rates) if (isZone(rate.zone)) delivery.rates[rate.zone] = String(Number(rate.price.toString()));
    delivery.freeFrom = freeFrom === null ? "" : String(Number(freeFrom.toString()));
    return delivery;
}

/** სერვერზე: მოსული JSON → მიწოდება (უცნობი ადგილები იგნორირდება, არატექსტური → null). */
export function parseShopDelivery(body: unknown): ShopDelivery | null {
    if (!body || typeof body !== "object") return null;
    const delivery = emptyShopDelivery();
    const rates = (body as { rates?: unknown }).rates;
    if (rates !== undefined) {
        if (!rates || typeof rates !== "object") return null;
        for (const zone of SHOP_DELIVERY_ZONES) {
            const value = (rates as Record<string, unknown>)[zone.value];
            if (value === undefined || value === null) continue;
            if (typeof value !== "string" || value.length > 20) return null;
            delivery.rates[zone.value] = value;
        }
    }
    const freeFrom = (body as { freeFrom?: unknown }).freeFrom;
    if (freeFrom !== undefined && freeFrom !== null) {
        if (typeof freeFrom !== "string" || freeFrom.length > 20) return null;
        delivery.freeFrom = freeFrom;
    }
    return delivery;
}

/**
 * კალათისთვის: ერთი მაღაზიის მიწოდება არჩეულ ადგილზე. subtotal — ამ მაღაზიის პროდუქტების ჯამი (მხოლოდ საყიდელი).
 * - nothing: საყიდელი არაფერია (ყველა ამოწურულია) — მიწოდებაც არ ითვლება;
 * - noRates: მაღაზიას ფასები ჯერ არ მიუთითებია; noDelivery: ამ ადგილზე არ აწვდის;
 * - pickZone: ადგილი ჯერ არ არის არჩეული — min/max ფასი; free: უფასოა (ზღვარი ან 0); paid: fee + რამდენი აკლია უფასომდე.
 */
export type ShopDeliveryQuote =
    | { kind: "nothing" } | { kind: "noRates" } | { kind: "noDelivery" }
    | { kind: "pickZone"; min: number; max: number }
    | { kind: "free"; byThreshold: boolean }
    | { kind: "paid"; fee: number; missing: number | null };

export function quoteShopDelivery(shop: { freeFrom: string | null; rates: Partial<Record<string, string>> }, zone: ShopDeliveryZone | null, subtotal: number): ShopDeliveryQuote {
    if (subtotal <= 0) return { kind: "nothing" };
    const prices = Object.entries(shop.rates).filter(([key]) => isZone(key)).map(([, price]) => Number(price));
    if (!prices.length) return { kind: "noRates" };
    const freeFrom = shop.freeFrom === null ? null : Number(shop.freeFrom);
    const reached = freeFrom !== null && subtotal >= freeFrom;
    if (!zone) return reached ? { kind: "free", byThreshold: true } : { kind: "pickZone", min: Math.min(...prices), max: Math.max(...prices) };
    const price = shop.rates[zone];
    if (price === undefined) return { kind: "noDelivery" };
    const fee = Number(price);
    if (fee === 0) return { kind: "free", byThreshold: false };
    if (reached) return { kind: "free", byThreshold: true };
    return { kind: "paid", fee, missing: freeFrom === null ? null : Math.round((freeFrom - subtotal) * 100) / 100 };
}

export const isShopDeliveryZone = isZone;
