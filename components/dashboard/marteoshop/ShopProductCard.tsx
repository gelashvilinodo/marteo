"use client";

import { useState } from "react";
import { Icon } from "@iconify/react";
import { shopCategoryLabel } from "@/lib/marteoshop/categories";
import type { ShopProductCard as Card, ShopProductStatus } from "@/lib/marteoshop/list";

const STATUS: Record<ShopProductStatus, { label: string; icon: string; tone: string }> = {
    visible: { label: "ჩანს მაღაზიაში", icon: "solar:eye-linear", tone: "bg-success/15 text-success" },
    out_of_stock: { label: "დამალულია: მარაგში არ არის", icon: "solar:box-minimalistic-linear", tone: "bg-warning/15 text-warning" },
    hidden: { label: "თქვენ დამალეთ", icon: "solar:eye-closed-linear", tone: "bg-text-secondary/15 text-text-secondary" },
};

const money = (value: string) => `${Number(value).toLocaleString("ka-GE", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ₾`;

export default function ShopProductCard({ product, onChanged, onEdit }: { product: Card; onChanged: (message: string) => void; onEdit: () => Promise<void> }) {
    const [busy, setBusy] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [error, setError] = useState("");
    const status = STATUS[product.status];
    const hidden = product.status === "hidden";

    async function send(method: "PATCH" | "DELETE", body?: unknown) {
        setBusy(true);
        setError("");
        try {
            const response = await fetch(`/api/marteoshop/products/${encodeURIComponent(product.id)}`, {
                method,
                headers: body ? { "Content-Type": "application/json" } : undefined,
                body: body ? JSON.stringify(body) : undefined,
            });
            const result = await response.json().catch(() => ({})) as { success?: boolean; message?: string };
            if (!response.ok || !result.success) throw new Error(result.message || "ცვლილება ვერ შეინახა.");
            onChanged(method === "DELETE" ? `„${product.name}“ წაიშალა მაღაზიიდან.` : hidden ? `„${product.name}“ ისევ ჩანს მაღაზიაში.` : `„${product.name}“ დაიმალა მაღაზიიდან.`);
        } catch (cause: unknown) {
            setError(cause instanceof Error ? cause.message : "კავშირი შეწყდა.");
            setBusy(false);
        }
    }

    return <article aria-busy={busy} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="relative aspect-square bg-background">
            {/* სრული ფოტო: 192px მინიატურა ქარდზე ბუნდოვანია. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {product.photoUrl ? <img src={product.photoUrl} alt="" loading="lazy" decoding="async" className={`h-full w-full object-cover ${product.status === "visible" ? "" : "opacity-60"}`} />
                : <span className="flex h-full items-center justify-center"><Icon icon="solar:gallery-linear" className="h-10 w-10 text-text-secondary" aria-hidden="true" /></span>}
            <span className={`absolute left-2 top-2 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold backdrop-blur ${status.tone}`}>
                <Icon icon={status.icon} className="h-3.5 w-3.5" aria-hidden="true" />{status.label}
            </span>
        </div>
        <div className="flex flex-1 flex-col gap-2 p-3">
            <h3 className="break-words font-semibold leading-snug text-text-primary">{product.name}</h3>
            <p className="text-xs text-text-secondary">{shopCategoryLabel(product.category) ?? product.category}</p>
            <div className="flex flex-wrap items-center gap-1.5" aria-label={`ფერები: ${product.colors.map(color => color.name).join(", ")}`}>
                {product.colors.map(color => <span key={color.name} title={color.name} className="h-5 w-5 rounded-full border border-border" style={{ backgroundColor: color.hex }} />)}
            </div>
            <p className="text-lg font-bold text-text-primary">{product.minPrice === product.maxPrice ? money(product.minPrice) : `${money(product.minPrice)} – ${money(product.maxPrice)}`}</p>
            <p className="text-xs text-text-secondary">
                {product.variants} ვარიანტი · მარაგში {product.inStockVariants}/{product.variants}{Number(product.goodStock) > 0 ? ` · ${product.goodStock} ერთეული` : ""}
            </p>
            {error && <p role="alert" className="text-xs text-danger">{error}</p>}
            <div className="mt-auto flex flex-wrap gap-2 pt-2">
                {confirming ? <>
                    <span className="w-full text-xs text-text-secondary">წაიშალოს მაღაზიიდან? მარაგი არ შეიცვლება.</span>
                    <button type="button" disabled={busy} onClick={() => void send("DELETE")} className="delete-button h-10 flex-1 rounded-xl border px-3 text-sm font-semibold disabled:opacity-50">წაშლა</button>
                    <button type="button" disabled={busy} onClick={() => setConfirming(false)} className="h-10 flex-1 rounded-xl border border-border px-3 text-sm font-medium">არა</button>
                </> : <>
                    <button type="button" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await onEdit(); } catch (cause: unknown) { setError(cause instanceof Error ? cause.message : "პროდუქტი ვერ ჩაიტვირთა."); } finally { setBusy(false); } }}
                        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-accent px-3 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50">
                        <Icon icon="solar:pen-linear" className="h-4 w-4" aria-hidden="true" />რედაქტირება
                    </button>
                    <button type="button" disabled={busy} onClick={() => void send("PATCH", { hidden: !hidden })}
                        className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-border px-3 text-sm font-medium disabled:opacity-50">
                        <Icon icon={hidden ? "solar:eye-linear" : "solar:eye-closed-linear"} className="h-4 w-4" aria-hidden="true" />{hidden ? "გამოჩენა" : "დამალვა"}
                    </button>
                    <button type="button" disabled={busy} onClick={() => setConfirming(true)} aria-label={`${product.name} — წაშლა`}
                        className="delete-action flex h-10 w-10 items-center justify-center rounded-xl border disabled:opacity-50">
                        <Icon icon="solar:trash-bin-minimalistic-linear" className="h-5 w-5" />
                    </button>
                </>}
            </div>
        </div>
    </article>;
}
