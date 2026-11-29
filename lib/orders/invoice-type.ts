// ინვოისის ტიპი: PRICED — ფასებით, NO_PRICES — ფასების გარეშე (კურიერი მხოლოდ გადასახდელს ხედავს).
export const INVOICE_TYPES = ["PRICED", "NO_PRICES"] as const;

export type InvoiceType = (typeof INVOICE_TYPES)[number];

export function isInvoiceType(value: unknown): value is InvoiceType {
    return INVOICE_TYPES.includes(value as InvoiceType);
}
