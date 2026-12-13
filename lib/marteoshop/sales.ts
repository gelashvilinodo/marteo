// marteoShop-ის გაყიდვის მონაცემები: იურიდიული პირი და ჩარიცხვის ანგარიში (მყიდველს არ უჩანს).
// ყველა ველი ჯერ არასავალდებულოა (სატესტო ეტაპი); სავალდებულო გახდება, როცა საიტზე ყიდვა ჩაირთვება.

export const SHOP_LEGAL_TYPES = [
    { value: "IE", label: "ინდივიდუალური მეწარმე (ი/მ)" },
    { value: "LLC", label: "შეზღუდული პასუხისმგებლობის საზოგადოება (შპს)" },
    { value: "OTHER", label: "სხვა" },
] as const;
export type ShopLegalType = typeof SHOP_LEGAL_TYPES[number]["value"];

export type ShopSales = {
    shopLegalType: ShopLegalType | "";
    shopLegalName: string;
    shopLegalCode: string;
    shopLegalAddress: string;
    // "" = არ არის მითითებული.
    shopVatPayer: "yes" | "no" | "";
    shopIban: string;
    shopAccountHolder: string;
};
export type ShopSalesField = keyof ShopSales;

export const SHOP_SALES_LIMITS = { shopLegalName: 200, shopLegalCode: 11, shopLegalAddress: 200, shopIban: 34, shopAccountHolder: 200 } as const;

export function emptyShopSales(): ShopSales {
    return { shopLegalType: "", shopLegalName: "", shopLegalCode: "", shopLegalAddress: "", shopVatPayer: "", shopIban: "", shopAccountHolder: "" };
}

/** IBAN ჰარების გარეშე, დიდი ასოებით. */
export const compactIban = (value: string) => value.replace(/\s+/g, "").toUpperCase();

/** ქართული IBAN: GE + 2 საკონტროლო ციფრი + 2 ასო (ბანკი) + 16 ციფრი, mod-97 შემოწმებით. */
export function isGeorgianIban(value: string) {
    const iban = compactIban(value);
    if (!/^GE\d{2}[A-Z]{2}\d{16}$/.test(iban)) return false;
    const digits = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, letter => String(letter.charCodeAt(0) - 55));
    let rest = 0;
    for (const digit of digits) rest = (rest * 10 + Number(digit)) % 97;
    return rest === 1;
}

const BANKS: Record<string, string> = { BG: "საქართველოს ბანკი", TB: "თიბისი ბანკი", LB: "ლიბერთი ბანკი", BS: "ბაზისბანკი", CD: "კრედო ბანკი", TR: "ტერაბანკი", PC: "პროკრედიტ ბანკი", HS: "ხალიკ ბანკი", VT: "VTB ბანკი", CR: "კარტუ ბანკი", SG: "სილქ როუდ ბანკი", PB: "პაშა ბანკი", IS: "ისბანკი", ZB: "ზირაათ ბანკი" };
/** ბანკის სახელი IBAN-ის მე-5–6 ასოებიდან (მხოლოდ მინიშნებისთვის). */
export function ibanBank(value: string) {
    const iban = compactIban(value);
    return /^GE\d{2}[A-Z]{2}/.test(iban) ? BANKS[iban.slice(4, 6)] ?? null : null;
}

/** IBAN ოთხ-ოთხად, წასაკითხად: GE29 BG00 0000 ... */
export const formatIban = (value: string) => compactIban(value).replace(/(.{4})(?=.)/g, "$1 ");

export function validateShopSales(sales: ShopSales): Partial<Record<ShopSalesField, string>> {
    const errors: Partial<Record<ShopSalesField, string>> = {};
    for (const [field, limit] of Object.entries(SHOP_SALES_LIMITS) as Array<[keyof typeof SHOP_SALES_LIMITS, number]>) {
        if (field !== "shopIban" && field !== "shopLegalCode" && sales[field].trim().length > limit) errors[field] = `მაქსიმუმ ${limit} სიმბოლო.`;
    }
    const code = sales.shopLegalCode.trim();
    // შპს-ს საიდენტიფიკაციო კოდი 9 ციფრია, ი/მ-ს პირადი ნომერი 11.
    if (code) {
        const expected = sales.shopLegalType === "LLC" ? [9] : sales.shopLegalType === "IE" ? [11] : [9, 11];
        if (!/^\d+$/.test(code) || !expected.includes(code.length)) errors.shopLegalCode = sales.shopLegalType === "LLC" ? "შპს-ს კოდი 9 ციფრია." : sales.shopLegalType === "IE" ? "ი/მ-ს კოდი (პირადი ნომერი) 11 ციფრია." : "კოდი 9 ან 11 ციფრია.";
    }
    if (sales.shopIban.trim() && !isGeorgianIban(sales.shopIban)) errors.shopIban = "IBAN არასწორია. შეამოწმეთ: GE, 2 ციფრი, ბანკის 2 ასო და 16 ციფრი.";
    return errors;
}

/** სერვერზე: მოსული JSON → მონაცემები (უცნობი მნიშვნელობა → null). */
export function parseShopSales(body: unknown): ShopSales | null {
    if (!body || typeof body !== "object") return null;
    const raw = body as Record<string, unknown>;
    const sales = emptyShopSales();
    for (const field of Object.keys(sales) as ShopSalesField[]) {
        const value = raw[field];
        if (value === undefined || value === null) continue;
        if (typeof value !== "string") return null;
        (sales as Record<ShopSalesField, string>)[field] = value;
    }
    if (sales.shopLegalType && !SHOP_LEGAL_TYPES.some(type => type.value === sales.shopLegalType)) return null;
    if (!["", "yes", "no"].includes(sales.shopVatPayer)) return null;
    return sales;
}

/** შესანახად: ცარიელი → null, IBAN ჰარების გარეშე. */
export function shopSalesToData(sales: ShopSales) {
    const text = (value: string) => value.trim() || null;
    return {
        shopLegalType: sales.shopLegalType || null,
        shopLegalName: text(sales.shopLegalName),
        shopLegalCode: text(sales.shopLegalCode),
        shopLegalAddress: text(sales.shopLegalAddress),
        shopVatPayer: sales.shopVatPayer === "" ? null : sales.shopVatPayer === "yes",
        shopIban: sales.shopIban.trim() ? compactIban(sales.shopIban) : null,
        shopAccountHolder: text(sales.shopAccountHolder),
    };
}

/** ბაზიდან ფორმისთვის. */
export function shopSalesFromRow(row: { shopLegalType: string | null; shopLegalName: string | null; shopLegalCode: string | null; shopLegalAddress: string | null; shopVatPayer: boolean | null; shopIban: string | null; shopAccountHolder: string | null } | null): ShopSales {
    if (!row) return emptyShopSales();
    return {
        shopLegalType: SHOP_LEGAL_TYPES.some(type => type.value === row.shopLegalType) ? row.shopLegalType as ShopLegalType : "",
        shopLegalName: row.shopLegalName ?? "",
        shopLegalCode: row.shopLegalCode ?? "",
        shopLegalAddress: row.shopLegalAddress ?? "",
        shopVatPayer: row.shopVatPayer === null ? "" : row.shopVatPayer ? "yes" : "no",
        shopIban: row.shopIban ? formatIban(row.shopIban) : "",
        shopAccountHolder: row.shopAccountHolder ?? "",
    };
}
