"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "@iconify/react";
import ShopLinkCard from "@/components/dashboard/marteoshop/ShopLinkCard";
import ShopCoverCard from "@/components/dashboard/marteoshop/ShopCoverCard";
import ShopStockPicker from "@/components/dashboard/marteoshop/ShopStockPicker";
import ShopProductEditor from "@/components/dashboard/marteoshop/ShopProductEditor";
import ShopProductCard from "@/components/dashboard/marteoshop/ShopProductCard";
import { draftFromSaved, draftFromStock, type ShopDraft } from "@/lib/marteoshop/draft";
import type { SavedShopProduct } from "@/lib/marteoshop/edit";
import type { ShopProductList } from "@/lib/marteoshop/list";

export default function MarteoShopView({ allowMaterials, list, q, shopUrl, cover }: {
    allowMaterials: boolean; list: ShopProductList; q: string; shopUrl: string | null;
    cover: { url: string | null; name: string; logoUrl: string | null };
}) {
    const router = useRouter();
    const pathname = usePathname();
    const [pending, startTransition] = useTransition();
    const [picking, setPicking] = useState(false);
    const [draft, setDraft] = useState<ShopDraft | null>(null);
    const [message, setMessage] = useState("");
    const [query, setQuery] = useState(q);

    const navigate = (next: { q?: string; page?: number }) => {
        const params = new URLSearchParams();
        const value = (next.q ?? q).trim();
        if (value) params.set("q", value);
        if (next.page && next.page > 1) params.set("page", String(next.page));
        startTransition(() => router.replace(params.size ? `${pathname}?${params}` : pathname, { scroll: false }));
    };
    // ძებნა აკრეფის შეჩერებისას.
    useEffect(() => {
        if (query.trim() === q) return;
        const timer = setTimeout(() => navigate({ q: query }), 350);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [query]);

    const refresh = (text: string) => { setMessage(text); startTransition(() => router.refresh()); };
    const empty = list.total === 0 && !q;

    async function openEdit(id: string) {
        setMessage("");
        const response = await fetch(`/api/marteoshop/products/${encodeURIComponent(id)}`, { cache: "no-store" });
        const result = await response.json().catch(() => ({})) as { success?: boolean; product?: SavedShopProduct; message?: string };
        if (!response.ok || !result.success || !result.product) throw new Error(result.message || "პროდუქტი ვერ ჩაიტვირთა.");
        setDraft(draftFromSaved(result.product));
    }

    return <main className="min-w-0 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto min-w-0 max-w-7xl space-y-5">
            <div>
                <h1 className="text-2xl font-semibold text-text-primary">marteoShop</h1>
                <p className="mt-1 text-sm text-text-secondary">აირჩიეთ, რომელი პროდუქტები გამოჩნდეს ონლაინ მაღაზიაში. რაოდენობა მარაგიდან ავტომატურად ახლდება.</p>
            </div>

            {shopUrl && <ShopLinkCard url={shopUrl} />}
            <ShopCoverCard coverUrl={cover.url} name={cover.name} logoUrl={cover.logoUrl} />

            {message && <p role="status" className="flex items-start gap-2 rounded-xl border border-success/30 bg-success/10 p-3 text-sm text-text-primary">
                <Icon icon="solar:check-circle-bold" className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />{message}
            </p>}

            <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => { setMessage(""); setPicking(true); }}
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-success px-4 text-sm font-semibold text-white">
                    <Icon icon="solar:add-circle-linear" className="h-5 w-5 shrink-0" aria-hidden="true" />ახალი პროდუქტის დამატება
                </button>
                {!empty && <label className="relative ml-auto block w-full sm:w-72">
                    <span className="sr-only">მაღაზიის პროდუქტის ძებნა</span>
                    <Icon icon="solar:magnifer-linear" className="absolute left-3 top-3 h-5 w-5 text-text-secondary" aria-hidden="true" />
                    <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="ძებნა სახელით"
                        className="h-11 w-full min-w-0 rounded-xl border border-border bg-surface pl-10 pr-3 text-[16px] outline-none focus:border-accent lg:text-sm" />
                </label>}
            </div>

            {empty ? <section aria-label="მაღაზიის პროდუქტები" className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-surface px-6 py-16 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10"><Icon icon="solar:shop-2-bold-duotone" className="h-8 w-8 text-accent" aria-hidden="true" /></span>
                <h2 className="font-semibold text-text-primary">მაღაზიაში ჯერ პროდუქტი არ გაქვთ</h2>
                <p className="max-w-md text-sm text-text-secondary">დააჭირეთ „ახალი პროდუქტის დამატებას“, აირჩიეთ პროდუქტი მარაგიდან, დაამატეთ ფოტოები და გამოაქვეყნეთ.</p>
            </section> : <section aria-label="მაღაზიის პროდუქტები" aria-busy={pending} className={pending ? "opacity-60 transition-opacity" : ""}>
                <p className="mb-3 text-sm text-text-secondary">{q ? `ნაპოვნია ${list.total}` : `სულ ${list.total} პროდუქტი`}</p>
                {list.items.length ? <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {list.items.map(product => <ShopProductCard key={`${product.id}-${product.status}`} product={product} onChanged={refresh} onEdit={() => openEdit(product.id)} />)}
                </div> : <p className="rounded-2xl border border-border bg-surface py-10 text-center text-sm text-text-secondary">ამ სახელით პროდუქტი ვერ მოიძებნა.</p>}
                {list.totalPages > 1 && <div className="mt-5 flex items-center justify-center gap-3">
                    <button type="button" disabled={pending || list.currentPage === 1} aria-label="წინა გვერდი" onClick={() => navigate({ page: list.currentPage - 1 })} className="flex h-10 w-10 items-center justify-center rounded-xl border border-border text-accent disabled:opacity-30"><Icon icon="solar:alt-arrow-left-linear" className="h-5 w-5" /></button>
                    <span className="text-sm text-text-secondary">{list.currentPage} / {list.totalPages}</span>
                    <button type="button" disabled={pending || list.currentPage === list.totalPages} aria-label="შემდეგი გვერდი" onClick={() => navigate({ page: list.currentPage + 1 })} className="flex h-10 w-10 items-center justify-center rounded-xl border border-border text-accent disabled:opacity-30"><Icon icon="solar:alt-arrow-right-linear" className="h-5 w-5" /></button>
                </div>}
            </section>}
        </div>

        {picking && <ShopStockPicker title="პროდუქტის არჩევა მარაგიდან" allowMaterials={allowMaterials} close={() => setPicking(false)}
            choose={item => { setPicking(false); setDraft(draftFromStock(item)); }} />}
        {draft && <ShopProductEditor initial={draft} allowMaterials={allowMaterials} close={() => setDraft(null)}
            onPublished={hidden => { const edited = draft.productId !== null; setDraft(null); refresh(edited ? "ცვლილებები შეინახა." : hidden ? "პროდუქტი შეინახა. მარაგში არ არის, ამიტომ marteoShop-ში დამალულია და მარაგის შემოსვლისას გამოჩნდება." : "პროდუქტი გამოქვეყნდა და marteoShop-ში ჩანს."); }} />}
    </main>;
}
