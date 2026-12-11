"use client";

import { useRef, useState } from "react";
import { Icon } from "@iconify/react";
import { prepareShopPhoto } from "@/lib/images/prepare-shop-photo";
import ShopCoverBanner from "@/components/shop/ShopCoverBanner";

/**
 * მაღაზიის გვერდის ქავერი: ატვირთვა, შეცვლა, წაშლა. წინასწარი ხედი ზუსტად ისეა, როგორც მაღაზიის გვერდზე
 * (იგივე ShopCoverBanner), ოღონდ დაფის სიგანეზე.
 */
export default function ShopCoverCard({ coverUrl, name, logoUrl }: { coverUrl: string | null; name: string; logoUrl: string | null }) {
    const input = useRef<HTMLInputElement>(null);
    const [cover, setCover] = useState(coverUrl);
    const [busy, setBusy] = useState<"" | "upload" | "remove">("");
    const [error, setError] = useState("");

    async function save(url: string | null) {
        const response = await fetch("/api/marteoshop/cover", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
        const result = await response.json().catch(() => ({})) as { success?: boolean; message?: string };
        if (!response.ok || !result.success) throw new Error(result.message || "ქავერი ვერ შეინახა. სცადეთ ხელახლა.");
        setCover(url);
    }

    async function upload(file: File) {
        setBusy("upload");
        setError("");
        try {
            const prepared = await prepareShopPhoto(file);
            const form = new FormData();
            form.set("file", prepared.file);
            if (prepared.thumbnail) form.set("thumbnail", prepared.thumbnail);
            const response = await fetch("/api/marteoshop/photos", { method: "POST", body: form });
            const result = await response.json().catch(() => ({})) as { success?: boolean; url?: string; message?: string };
            if (!response.ok || !result.success || !result.url) throw new Error(result.message || "ფოტო ვერ აიტვირთა. სცადეთ ხელახლა.");
            await save(result.url);
        } catch (cause: unknown) {
            setError(cause instanceof Error ? cause.message : "ფოტო ვერ აიტვირთა.");
        } finally {
            setBusy("");
        }
    }

    async function remove() {
        setBusy("remove");
        setError("");
        try { await save(null); } catch (cause: unknown) { setError(cause instanceof Error ? cause.message : "ქავერი ვერ წაიშალა."); } finally { setBusy(""); }
    }

    return <section aria-labelledby="shop-cover-title" className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
                <h2 id="shop-cover-title" className="font-semibold text-text-primary">მაღაზიის ქავერი</h2>
                <p className="mt-0.5 text-sm text-text-secondary">დაბალი, განიერი ფოტო მაღაზიის გვერდის თავში. საუკეთესოა 2000×500 ზომის; მთავარი დეტალი შუაში მოათავსეთ, რადგან ტელეფონზე გვერდებიდან ოდნავ იჭრება.</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
                <button type="button" disabled={Boolean(busy)} onClick={() => input.current?.click()}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-white disabled:opacity-60">
                    <Icon icon={busy === "upload" ? "svg-spinners:180-ring" : "solar:gallery-add-linear"} className="h-5 w-5" aria-hidden="true" />
                    {busy === "upload" ? "იტვირთება..." : cover ? "ქავერის შეცვლა" : "ქავერის ატვირთვა"}
                </button>
                {cover && <button type="button" disabled={Boolean(busy)} onClick={remove}
                    className="delete-action inline-flex h-11 items-center gap-2 rounded-xl border px-4 text-sm disabled:opacity-60">
                    <Icon icon="solar:trash-bin-minimalistic-linear" className="h-5 w-5" aria-hidden="true" />წაშლა
                </button>}
            </div>
        </div>
        <input ref={input} type="file" accept="image/*,.heic,.heif,.dng" className="hidden"
            onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void upload(file); }} />

        <div className="mt-4">
            {cover ? <ShopCoverBanner name={name} logoUrl={logoUrl} coverUrl={cover} subtitle="მაღაზია" as="p" />
                : <button type="button" disabled={Boolean(busy)} onClick={() => input.current?.click()}
                    className="flex aspect-[2/1] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-background text-sm text-text-secondary hover:border-accent sm:aspect-[3/1] lg:aspect-[4/1]">
                    <Icon icon="solar:gallery-wide-linear" className="h-8 w-8 text-accent" aria-hidden="true" />ქავერი ჯერ არ გაქვთ
                </button>}
        </div>
        {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
        <p role="status" aria-live="polite" className="sr-only">{busy === "upload" ? "ქავერი იტვირთება" : ""}</p>
    </section>;
}
