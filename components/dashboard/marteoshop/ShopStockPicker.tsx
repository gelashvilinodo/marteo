"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import ProductThumbnail from "@/components/shared/ProductThumbnail";
import type { ShopStockItem, ShopStockPage } from "@/lib/marteoshop/stock-picker";

type Props = {
    title: string;
    allowMaterials: boolean;
    // „სხვა ფერი / სხვა ზომა“: იგივე სახელის ვარიანტები თავში, უკვე არჩეულები სიაში აღარ ჩანს.
    preferName?: string;
    excludeIds?: string[];
    // მეორე ვარიანტი იმავე წყაროდან უნდა იყოს (პროდუქტი ან მასალა), ამიტომ ჩანართი იკეტება.
    lockedKind?: "products" | "materials";
    // რედაქტირებისას ამ პროდუქტის ვარიანტები ხელახლა ასარჩევია.
    editingId?: string | null;
    close: () => void;
    choose: (item: ShopStockItem) => void;
};

const stockLabel = (item: ShopStockItem) => `${item.goodStock}${item.unit ? ` ${item.unit}` : " ცალი"}`;

export default function ShopStockPicker({ title, allowMaterials, preferName = "", excludeIds = [], lockedKind, editingId, close, choose }: Props) {
    const dialog = useRef<HTMLDialogElement>(null);
    const [kind, setKind] = useState<"products" | "materials">(lockedKind ?? "products");
    const [query, setQuery] = useState("");
    const [page, setPage] = useState(1);
    const [data, setData] = useState<ShopStockPage | null>(null);
    const [busy, setBusy] = useState(true);
    const [error, setError] = useState("");
    const [revision, setRevision] = useState(0);
    const excludeKey = excludeIds.join(",");

    useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
    useEffect(() => {
        const controller = new AbortController();
        let active = true;
        const timer = setTimeout(async () => {
            try {
                const params = new URLSearchParams({ q: query, page: String(page), kind, prefer: preferName });
                for (const id of excludeKey ? excludeKey.split(",") : []) params.append("exclude", id);
                if (editingId) params.set("editing", editingId);
                const response = await fetch(`/api/marteoshop/stock?${params}`, { cache: "no-store", signal: controller.signal });
                const result = await response.json() as ShopStockPage & { success?: boolean; message?: string };
                if (!response.ok || !result.success) throw new Error(result.message || "მარაგი ვერ ჩაიტვირთა.");
                if (active) { setData(result); setError(""); }
            } catch (cause: unknown) {
                if (active && !(cause instanceof Error && cause.name === "AbortError")) setError(cause instanceof Error ? cause.message : "კავშირი შეწყდა.");
            } finally {
                if (active) setBusy(false);
            }
        }, query ? 250 : 0);
        return () => { active = false; clearTimeout(timer); controller.abort(); };
    }, [query, page, kind, preferName, excludeKey, editingId, revision]);

    const preferred = preferName.trim().toLowerCase();
    const showTabs = allowMaterials && !lockedKind;

    return <dialog ref={dialog} onCancel={event => { event.preventDefault(); event.stopPropagation(); close(); }} onClose={event => event.stopPropagation()}
        onClick={event => { if (event.currentTarget === event.target) close(); }} aria-labelledby="shop-stock-picker-title"
        className="fixed inset-0 m-auto flex max-h-[90dvh] w-[calc(100%_-_1.5rem)] max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-surface p-0 text-text-primary shadow-2xl backdrop:bg-black/30 backdrop:backdrop-blur-sm">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border p-4">
            <h2 id="shop-stock-picker-title" className="flex items-center gap-2 font-semibold"><Icon icon="solar:box-linear" className="h-5 w-5 text-success" aria-hidden="true" />{title}</h2>
            <button type="button" onClick={close} aria-label="დახურვა" className="flex h-10 w-10 items-center justify-center rounded-xl border border-border"><Icon icon="solar:close-circle-linear" className="h-6 w-6" /></button>
        </div>
        <div className="shrink-0 p-4">
            {showTabs && <div role="tablist" aria-label="მარაგის ტიპი" className="relative mb-3 grid h-10 grid-cols-2 rounded-xl border border-border bg-background p-1">
                <span aria-hidden="true" className={`absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-lg bg-accent/15 transition-transform duration-200 motion-reduce:transition-none ${kind === "materials" ? "translate-x-full" : "translate-x-0"}`} />
                {([["products", "პროდუქტები", "solar:box-linear"], ["materials", "მასალები", "solar:layers-linear"]] as const).map(([id, label, icon]) =>
                    <button key={id} type="button" role="tab" aria-selected={kind === id}
                        onClick={() => { if (kind === id) return; setKind(id); setPage(1); setQuery(""); setData(null); setError(""); setBusy(true); }}
                        className={`relative z-10 flex min-w-0 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors ${kind === id ? "text-accent" : "text-text-secondary"}`}>
                        <Icon icon={icon} className="h-4 w-4 shrink-0" aria-hidden="true" />{label}
                    </button>)}
            </div>}
            <label className="relative block">
                <span className="sr-only">{kind === "materials" ? "მასალის ძებნა" : "პროდუქტის ძებნა"}</span>
                <Icon icon="solar:magnifer-linear" className="absolute left-3 top-3 h-5 w-5 text-text-secondary" aria-hidden="true" />
                <input autoFocus value={query} onChange={event => { setQuery(event.target.value); setPage(1); setBusy(true); }}
                    placeholder={kind === "materials" ? "მასალის სახელი, ფერი ან ზომა" : "სახელი, SKU, ფერი ან ზომა"}
                    className="h-11 w-full min-w-0 rounded-xl border border-border bg-background pl-10 pr-3 text-[16px] outline-none focus:border-accent lg:text-sm" />
            </label>
        </div>
        <div aria-busy={busy} className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
            {busy ? <p role="status" className="flex items-center justify-center gap-2 py-12 text-sm text-text-secondary"><Icon icon="solar:refresh-linear" className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />იტვირთება…</p>
                : error ? <div role="alert" className="py-6 text-sm text-danger">{error}<button type="button" onClick={() => { setBusy(true); setRevision(value => value + 1); }} className="ml-3 underline">ხელახლა ცდა</button></div>
                : data?.items.length ? <ul className="space-y-2">{data.items.map(item => {
                    const empty = Number(item.goodStock) <= 0;
                    const related = preferred !== "" && item.name.trim().toLowerCase() === preferred;
                    return <li key={item.id} className={`flex min-w-0 flex-wrap items-center gap-3 rounded-xl border p-3 ${related ? "border-accent/50 bg-accent/5" : "border-border"}`}>
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-background">
                            {item.imageUrl ? <ProductThumbnail src={item.imageUrl} alt="" width={48} height={48} unoptimized className="h-full w-full object-cover" /> : <Icon icon={item.source === "MATERIAL" ? "solar:layers-linear" : "solar:box-linear"} className="h-6 w-6 text-accent" aria-hidden="true" />}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="break-words text-sm font-medium">{item.name}</p>
                            <p className="mt-1 break-words text-xs text-text-secondary">{[item.sku, item.color, item.size].filter(Boolean).join(" · ") || "ფერი და ზომა მითითებული არ არის"}</p>
                            <p className={`mt-1 text-xs font-medium ${empty ? "text-warning" : "text-success"}`}>{empty ? "მარაგში არ არის" : `მარაგში: ${stockLabel(item)}`}</p>
                        </div>
                        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                            {item.inShop
                                ? <span className="inline-flex h-10 items-center gap-2 rounded-xl bg-background px-3 text-xs text-text-secondary"><Icon icon="solar:shop-2-linear" className="h-4 w-4" aria-hidden="true" />უკვე მაღაზიაშია</span>
                                : <button type="button" onClick={() => choose(item)} className="inline-flex h-10 items-center gap-2 rounded-xl border border-success/40 px-3 text-xs font-medium text-success hover:bg-success/5">
                                    <Icon icon="solar:add-circle-linear" className="h-4 w-4" aria-hidden="true" />არჩევა
                                </button>}
                        </div>
                    </li>;
                })}</ul>
                : <p className="py-10 text-center text-sm text-text-secondary">{kind === "materials" ? "მასალა ვერ მოიძებნა." : "პროდუქტი ვერ მოიძებნა."}</p>}
        </div>
        {data && data.totalPages > 1 && <div className="flex shrink-0 items-center justify-center gap-3 border-t border-border p-3">
            <button type="button" disabled={busy || data.currentPage === 1} aria-label="წინა გვერდი" onClick={() => { setPage(data.currentPage - 1); setBusy(true); }} className="flex h-10 w-10 items-center justify-center rounded-xl border border-border text-accent disabled:opacity-30"><Icon icon="solar:alt-arrow-left-linear" className="h-5 w-5" /></button>
            <span className="text-sm text-text-secondary">{data.currentPage} / {data.totalPages}</span>
            <button type="button" disabled={busy || data.currentPage === data.totalPages} aria-label="შემდეგი გვერდი" onClick={() => { setPage(data.currentPage + 1); setBusy(true); }} className="flex h-10 w-10 items-center justify-center rounded-xl border border-border text-accent disabled:opacity-30"><Icon icon="solar:alt-arrow-right-linear" className="h-5 w-5" /></button>
        </div>}
    </dialog>;
}
