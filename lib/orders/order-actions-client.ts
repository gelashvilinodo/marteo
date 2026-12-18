"use client";

export type OrderMutationResult = {
    id: string;
    number: number | null;
    version: number;
    action: string;
    readyToDelete?: boolean;
};
export class OrderActionError extends Error {
    constructor(message: string, public status: number) { super(message); this.name = "OrderActionError"; }
}
export async function sendOrderAction(
    orderId: string,
    action:
        | "edit"
        | "status"
        | "return"
        | "delete"
        | "link"
        | "exchange"
        | "refund"
        | "resolve-payment"
        | "cancel-deletion"
        | "shop-confirm",
    payload: Record<string, unknown>,
    signal?: AbortSignal,
) {
    // ერთი გამოძახების ყველა ქსელური განმეორება ერთსა და იმავე requestId-ს იყენებს.
    const body = JSON.stringify({ ...payload, requestId: typeof payload.requestId === "string" ? payload.requestId : crypto.randomUUID() });
    const suffix = action === "edit" || action === "delete" ? "" : action === "link" ? "/invoice/link" : `/${action}`;
    const method = action === "delete" ? "DELETE" : action === "edit" || action === "status" ? "PATCH" : "POST";
    for (let attempt = 0; ; attempt++) {
        try {
            const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}${suffix}`, { method, headers: { "Content-Type": "application/json" }, body, signal });
            const data = await response.json() as { success?: boolean; message?: string; order?: OrderMutationResult };
            if (!response.ok || !data.success || !data.order) throw new OrderActionError(data.message || "მოქმედება ვერ შესრულდა.", response.status);
            return data.order;
        } catch (cause: unknown) {
            if (signal?.aborted || cause instanceof OrderActionError && cause.status < 500 || attempt >= 1) throw cause;
        }
    }
}
