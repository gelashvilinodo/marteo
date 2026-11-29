import type { OrderInvoiceData } from "./invoice-types";

// ინვოისის ბოლო ნაწილი: თანხების სტრიქონები და დიდი სტატუსი კურიერისთვის.
// ერთი წესი ეკრანის ინვოისსაც და PDF-საც, რომ ერთნაირი იყოს.
export type InvoiceSummaryRow = { label: string; value: string; grand?: boolean };
export type InvoiceSummary = {
    rows: InvoiceSummaryRow[];
    // დიდად ნაჩვენები სტატუსი. amount null — მხოლოდ სიტყვა, თანხის გარეშე.
    status: { label: string; amount: string | null } | null;
};

export const INVOICE_PAID_LABEL = "გადახდილია";
export const INVOICE_DUE_LABEL = "გადასახდელი";

export function invoiceSummary(invoice: OrderInvoiceData): InvoiceSummary {
    const remaining = Number(invoice.remainingAmount);
    const unknown = invoice.paymentStatus === "UNKNOWN";

    if (invoice.type === "NO_PRICES") {
        // ფასები არ ჩანს. კურიერს მხოლოდ ის სჭირდება, აიღოს თუ არა თანხა და რამდენი.
        if (unknown) return { rows: [], status: null };
        return remaining > 0
            ? { rows: [], status: { label: INVOICE_DUE_LABEL, amount: invoice.remainingAmount } }
            : { rows: [], status: { label: INVOICE_PAID_LABEL, amount: null } };
    }

    const rows: InvoiceSummaryRow[] = [
        { label: "პროდუქტები", value: invoice.productsTotal },
        { label: "მიწოდება", value: invoice.courierFee },
        { label: "სულ", value: invoice.total, grand: true },
    ];
    if (unknown) return { rows, status: null };

    const fullyPaid = invoice.paymentStatus === "PAID" && remaining === 0;
    // სრულად გადახდილზე თანხა აღარ მეორდება: კურიერი მხოლოდ „გადახდილიას“ ხედავს.
    if (!fullyPaid) rows.push({ label: "გადახდილი", value: invoice.paidAmount });
    if (remaining > 0) rows.push({ label: "დარჩენილი", value: invoice.remainingAmount });
    if (Number(invoice.refundDue) > 0) rows.push({ label: "დასაბრუნებელი", value: invoice.refundDue });

    return { rows, status: fullyPaid ? { label: INVOICE_PAID_LABEL, amount: null } : null };
}

// ზედა ბლოკში გადახდის სტატუსი. ფასების გარეშე ინვოისზე დაუზუსტებელი არ ჩანს.
export function invoicePaymentLabel(invoice: OrderInvoiceData): string | null {
    if (invoice.type === "NO_PRICES" && invoice.paymentStatus === "UNKNOWN") return null;
    return {
        PAID: INVOICE_PAID_LABEL,
        UNPAID: "გადასახდელი",
        PARTIALLY_PAID: "ნაწილობრივ გადახდილი",
        COURIER_ONLY_PAID: "მხოლოდ კურიერის საფასურია გადახდილი",
        UNKNOWN: "გადახდა დაუზუსტებელია",
    }[invoice.paymentStatus];
}
