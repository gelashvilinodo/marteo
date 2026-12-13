"use client";

import { useState } from "react";
import { Icon } from "@iconify/react";
import { shopCategoryLabel } from "@/lib/marteoshop/categories";
import { money } from "@/lib/marteoshop/money";
import type { ShopProductCard as Card, ShopProductStatus } from "@/lib/marteoshop/list";

// სტატუსი ფოტოზე: ტელეფონზე ორ სვეტში მოკლე წარწერა ეტევა, სრული ახსნა title-ში და ეკრანის წამკითხველისთვის.
const STATUS: Record<ShopProductStatus, { label: string; full: string; icon: string; tone: string }> = {
    visible: { label: "ჩანს", full: "ჩანს მაღაზიაში", icon: "solar:eye-bold", tone: "bg-success text-white" },
    out_of_stock: { label: "მარაგი არ არის", full: "დამალულია: მარაგში არ არის", icon: "solar:box-minimalistic-bold", tone: "bg-warning text-white" },
    hidden: { label: "დამალული", full: "თქვენ დამალეთ", icon: "solar:eye-closed-bold", tone: "bg-[#0f1c2e]/75 text-white" },
};

const roundButton = "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition active:scale-90 disabled:opacity-50 motion-reduce:transition-none sm:h-10 sm:w-10";

/**
 * დაშბორდის ქარდი marteoShop-ის ქარდის მსგავსად (მომრგვალებული ჩარჩო, შიგნით დიდი მომრგვალებული ფოტო),
 * ოღონდ მართეოს ფერებით. ფოტოზე დაჭერა რედაქტირებას ხსნის. ტელეფონზე ორი სვეტია, ამიტომ ღილაკები მრგვალი ხატულებია.
 */
export default function ShopProductCard({ product, onChanged, onEdit }: { product: Card; onChanged: (message: string) => void; onEdit: () => Promise<void> }) {
    const [busy, setBusy] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [error, setError] = useState("");
    const status = STATUS[product.status];
    const hidden = product.status === "hidden";
    const price = product.minPrice === product.maxPrice ? money(product.minPrice) : `${money(product.minPrice)}-დან`;
    // ფასდაკლება: ფოტოზე მარჯვნივ ლურჯი ნიშანი, ქარდს ლურჯი ჩარჩო, ძველი ფასი გადახაზული (მხოლოდ ერთი ფასისას).
    const discount = product.discount;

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

    async function edit() {
        setBusy(true);
        setError("");
        try { await onEdit(); } catch (cause: unknown) { setError(cause instanceof Error ? cause.message : "პროდუქტი ვერ ჩაიტვირთა."); } finally { setBusy(false); }
    }

    return <article aria-busy={busy} className={`flex h-full min-w-0 flex-col rounded-[18px] border bg-surface p-1.5 ${discount ? "border-accent ring-1 ring-accent" : "border-border"} transition-shadow hover:shadow-[0_14px_34px_-16px_rgba(8,31,70,0.35)] sm:rounded-[26px] sm:p-2`}>
        <button type="button" onClick={() => void edit()} disabled={busy} aria-label={`${product.name} — რედაქტირება`}
            className="group relative aspect-[4/5] w-full shrink-0 overflow-hidden rounded-[13px] bg-background outline-none focus-visible:ring-2 focus-visible:ring-accent sm:rounded-[20px]">
            {/* სრული ფოტო: 192px მინიატურა დიდ ფოტოზე ბუნდოვანია. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {product.photoUrl ? <img src={product.photoUrl} alt="" loading="lazy" decoding="async" draggable={false}
                className={`absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.03] motion-reduce:transition-none ${product.status === "visible" ? "" : "opacity-55 grayscale-[35%]"}`} />
                : <span className="absolute inset-0 flex items-center justify-center"><Icon icon="solar:gallery-linear" className="h-10 w-10 text-text-secondary" aria-hidden="true" /></span>}
            <span title={status.full} className={`absolute left-1.5 top-1.5 inline-flex max-w-[calc(100%-0.75rem)] items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold sm:left-2.5 sm:top-2.5 sm:px-2.5 sm:py-1 sm:text-xs ${status.tone}`}>
                <Icon icon={status.icon} className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span className="truncate" aria-hidden="true">{status.label}</span><span className="sr-only">{status.full}</span>
            </span>
            {discount && <span className="absolute right-0 top-1.5 flex items-center gap-1 rounded-l-full bg-accent py-0.5 pl-2 pr-2 text-[11px] font-bold text-white sm:top-2.5 sm:py-1 sm:pl-2.5 sm:pr-3 sm:text-sm">
                <Icon icon="solar:tag-price-bold" className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="sr-only">ფასდაკლება </span>-{discount.percent}%{discount.upTo ? "-მდე" : ""}
            </span>}
            {product.colors.length > 0 && <span aria-label={`ფერები: ${product.colors.map(color => color.name).join(", ")}`}
                className="absolute bottom-2 left-1/2 flex max-w-[85%] -translate-x-1/2 gap-1.5 overflow-hidden rounded-full bg-[#0f1c2e]/40 px-2 py-1.5 backdrop-blur-md">
                {product.colors.map(color => <span key={color.name} title={color.name} className="block h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/70" style={{ backgroundColor: color.hex }} />)}
            </span>}
        </button>

        <div className="flex flex-1 flex-col px-1 pb-0.5 pt-2 sm:px-2 sm:pb-1 sm:pt-3">
            <h3 className="line-clamp-2 break-words text-sm font-semibold leading-snug text-text-primary sm:text-base">{product.name}</h3>
            <p className="mt-0.5 truncate text-[11px] text-text-secondary sm:text-xs">{shopCategoryLabel(product.category) ?? product.category}</p>
            <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5 leading-none">
                <span className={`text-[15px] font-bold sm:text-lg ${discount ? "text-accent" : "text-text-primary"}`}>{price}</span>
                {discount?.oldPrice && <s className="text-xs font-medium text-text-secondary sm:text-sm"><span className="sr-only">ძველი ფასი </span>{money(discount.oldPrice)}</s>}
            </p>
            <p className="mt-1 text-[11px] text-text-secondary sm:text-xs">
                მარაგში {product.inStockVariants}/{product.variants}{Number(product.goodStock) > 0 ? ` · ${product.goodStock} ც.` : ""}
            </p>
            {error && <p role="alert" className="mt-1.5 text-xs text-danger">{error}</p>}

            <div className="mt-auto flex items-center gap-1.5 pt-2.5 sm:gap-2 sm:pt-3">
                {confirming ? <>
                    <span className="min-w-0 flex-1 text-xs font-medium leading-tight text-text-primary">წაიშალოს?</span>
                    <button type="button" disabled={busy} onClick={() => void send("DELETE")} aria-label="დიახ, წაიშალოს მაღაზიიდან (მარაგი არ შეიცვლება)" title="წაშლა"
                        className={`delete-button ${roundButton}`}><Icon icon="solar:trash-bin-minimalistic-linear" className="h-[18px] w-[18px]" /></button>
                    <button type="button" disabled={busy} onClick={() => setConfirming(false)} aria-label="არა" title="არა"
                        className={`${roundButton} border-border text-text-secondary hover:bg-background`}><Icon icon="solar:close-circle-linear" className="h-[18px] w-[18px]" /></button>
                </> : <>
                    <button type="button" disabled={busy} onClick={() => void edit()} aria-label="რედაქტირება" title="რედაქტირება"
                        className="inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full bg-accent px-3 text-sm font-semibold text-white transition hover:bg-accent-hover active:scale-[0.97] disabled:opacity-50 motion-reduce:transition-none sm:h-10">
                        <Icon icon="solar:pen-linear" className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="hidden truncate sm:inline">რედაქტირება</span>
                    </button>
                    <button type="button" disabled={busy} onClick={() => void send("PATCH", { hidden: !hidden })} aria-label={hidden ? "მაღაზიაში გამოჩენა" : "მაღაზიიდან დამალვა"} title={hidden ? "გამოჩენა" : "დამალვა"}
                        className={`${roundButton} border-border text-accent hover:bg-accent/10`}>
                        <Icon icon={hidden ? "solar:eye-linear" : "solar:eye-closed-linear"} className="h-[18px] w-[18px]" aria-hidden="true" />
                    </button>
                    <button type="button" disabled={busy} onClick={() => setConfirming(true)} aria-label={`${product.name} — წაშლა`} title="წაშლა"
                        className={`delete-action ${roundButton}`}>
                        <Icon icon="solar:trash-bin-minimalistic-linear" className="h-[18px] w-[18px]" />
                    </button>
                </>}
            </div>
        </div>
    </article>;
}
