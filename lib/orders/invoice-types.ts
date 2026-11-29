import type { InvoicePaper } from "./invoice-paper";
import type { InvoiceType } from "./invoice-type";

export type OrderInvoiceData = {
    number: number | null;
    // შეკვეთაზე შენახული ტიპი: ფასებით ან ფასების გარეშე.
    type: InvoiceType;
    createdAt: string;
    notes: string;
    status: "PROCESSING" | "SHIPPED" | "COMPLETED" | "CANCELED" | "RETURNED";
    paymentStatus: "UNPAID" | "PAID" | "COURIER_ONLY_PAID" | "PARTIALLY_PAID" | "UNKNOWN";
    // ბიზნესის პარამეტრებში არჩეული ზომა, რომლითაც ბეჭდვა იხსნება.
    defaultPaper: InvoicePaper;
    business: { name: string; logoUrl: string | null; phone: string | null; email: string | null; address: string | null };
    recipient: { name: string; phone: string; address: string };
    items: {
        name: string;
        imageUrl?: string | null;
        color: string | null;
        size: string | null;
        condition: "GOOD" | "DEFECTIVE";
        quantity: number;
        unit?:string;
        unitPrice: string;
        total: string;
    }[];
    productsTotal: string;
    courierFee: string;
    total: string;
    paidAmount: string;
    remainingAmount: string;
    refundDue: string;
    publicUrl: string | null;
    qrDataUrl: string | null;
    version: number;
    printState: "NEW" | "PRINTED" | "UPDATED";
    printedAt: string | null;
};
