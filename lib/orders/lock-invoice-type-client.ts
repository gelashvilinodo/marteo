"use client";

import type { OrderInvoiceData } from "./invoice-types";

// ბეჭდვისას ან PDF-ისას ინვოისის ტიპი შეკვეთაზე იკეტება. ფონურად იგზავნება:
// ბეჭდვას არ აყოვნებს და შეცდომის შემთხვევაში ბეჭდვა მაინც გრძელდება.
export function lockPrintedInvoiceTypes(entries: { id: string; invoice: OrderInvoiceData }[]) {
    for (let start = 0; start < entries.length; start += 100) {
        const items = entries.slice(start, start + 100).map(entry => ({ id: entry.id, type: entry.invoice.type }));
        void fetch("/api/orders/invoices/lock-type", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ items }),
            keepalive: true,
        }).catch(() => undefined);
    }
}
