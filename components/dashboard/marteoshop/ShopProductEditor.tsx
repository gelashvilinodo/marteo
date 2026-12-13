"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import ShopStockPicker from "@/components/dashboard/marteoshop/ShopStockPicker";
import ShopColorPhotos from "@/components/dashboard/marteoshop/ShopColorPhotos";
import { useOrderLeaveGuard } from "@/components/dashboard/orders/useOrderLeaveGuard";
import { SHOP_CATEGORIES } from "@/lib/marteoshop/categories";
import {
    addColorFromStock, addSizeFromStock, changeSizePrice, chosenStockIds, isHexColor, outOfStockSizes, publishPayload, validateDraft,
    type DraftColor, type DraftSize, type ShopDraft,
} from "@/lib/marteoshop/draft";

type Picker = { type: "color" } | { type: "size"; colorKey: string } | null;

const input = "h-11 w-full min-w-0 rounded-xl border bg-background px-3 text-[16px] outline-none focus:border-accent lg:text-sm";
const border = (error?: string) => error ? "border-danger" : "border-border";

function FieldError({ id, message }: { id: string; message?: string }) {
    return message ? <p id={id} className="mt-1 text-xs text-danger">{message}</p> : null;
}

export default function ShopProductEditor({ initial, allowMaterials, close, onPublished }: { initial: ShopDraft; allowMaterials: boolean; close: () => void; onPublished: (hidden: boolean) => void }) {
    const editing = initial.productId !== null;
    const dialog = useRef<HTMLDialogElement>(null);
    const [draft, setDraft] = useState(initial);
    const [picker, setPicker] = useState<Picker>(null);
    const [showErrors, setShowErrors] = useState(false);
    const [confirmEmpty, setConfirmEmpty] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState("");
    // რომელ ფერებს აქვთ მიმდინარე ატვირთვა: ამ დროს გამოქვეყნება არ შეიძლება.
    const [uploads, setUploads] = useState<ReadonlySet<string>>(new Set());
    const setUploading = useCallback((colorKey: string, busy: boolean) => setUploads(current => {
        if (current.has(colorKey) === busy) return current;
        const next = new Set(current);
        if (busy) next.add(colorKey); else next.delete(colorKey);
        return next;
    }), []);
    const uploading = uploads.size > 0;
    // ახალი შეკვეთის ფანჯარასავით: ჰედერის ქვემოთ (ტელეფონზეც ჩანს), კომპიუტერზე საიდბარის გვერდით, მთელ დარჩენილ ეკრანზე.
    // არამოდალური show(), რომ ჰედერი ზემოთ დარჩეს; უკანა გვერდი არ სქროლავს.
    useEffect(() => {
        const element = dialog.current;
        const previous = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        if (!element?.open) element?.show();
        return () => { element?.close(); document.body.style.overflow = previous; };
    }, []);

    // გაფრთხილება: ახალი (ჯერ გამოუქვეყნებელი) პროდუქტი ან შეუნახავი ცვლილება — განახლება, სხვა გვერდზე გადასვლა,
    // „უკან“ და დახურვა დასტურს ითხოვს (იგივე დამცავი, რაც ახალ შეკვეთას აქვს).
    const dirty = !editing || JSON.stringify(draft) !== JSON.stringify(initial);
    const canLeave = useCallback(() => {
        if (saving) { window.alert("მიმდინარეობს შენახვა. დაელოდეთ დასრულებას."); return false; }
        if (uploading) return window.confirm("ფოტოები ჯერ იტვირთება. OK-ზე დაჭერით ატვირთვა შეწყდება და ცვლილებები დაიკარგება.");
        if (!dirty) return true;
        return window.confirm(editing ? "ცვლილებები შენახული არ არის. OK-ზე დაჭერით დაკარგავთ შეყვანილ მონაცემებს." : "პროდუქტი ჯერ გამოქვეყნებული არ არის. OK-ზე დაჭერით დაკარგავთ შეყვანილ მონაცემებს.");
    }, [saving, uploading, dirty, editing]);
    useOrderLeaveGuard({ open: true, dirty: dirty || uploading, canLeave, leave: close });
    const requestClose = () => { if (canLeave()) close(); };

    const errors = validateDraft(draft);
    const visible = showErrors ? errors : {};
    const update = (patch: Partial<ShopDraft>) => setDraft(value => ({ ...value, ...patch }));
    const updateColor = (key: string, patch: Partial<DraftColor>) =>
        setDraft(value => ({ ...value, colors: value.colors.map(color => color.key === key ? { ...color, ...patch } : color) }));
    const updateSize = (colorKey: string, sizeKey: string, patch: Partial<DraftSize>) =>
        setDraft(value => ({ ...value, colors: value.colors.map(color => color.key !== colorKey ? color : { ...color, sizes: color.sizes.map(size => size.key === sizeKey ? { ...size, ...patch } : size) }) }));
    // ფასის ველები ერთმანეთს ავსებს (ფასდაკლებული ფასი ↔ პროცენტი), lib/marteoshop/draft.ts.
    const updatePrice = (colorKey: string, sizeKey: string, field: "price" | "discountPrice" | "discountPercent", text: string) =>
        setDraft(value => ({ ...value, colors: value.colors.map(color => color.key !== colorKey ? color : { ...color, sizes: color.sizes.map(size => size.key === sizeKey ? changeSizePrice(size, field, text) : size) }) }));
    const removeColor = (key: string) => { setDraft(value => ({ ...value, colors: value.colors.filter(color => color.key !== key) })); setUploading(key, false); };
    const removeSize = (colorKey: string, sizeKey: string) =>
        setDraft(value => ({ ...value, colors: value.colors.map(color => color.key !== colorKey ? color : { ...color, sizes: color.sizes.filter(size => size.key !== sizeKey) }) }));

    async function publish() {
        if (uploading || saving) return;
        setShowErrors(true);
        setSaveError("");
        if (Object.keys(errors).length) {
            dialog.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
            return;
        }
        if (outOfStockSizes(draft).length && !confirmEmpty) { setConfirmEmpty(true); return; }
        setConfirmEmpty(false);
        setSaving(true);
        try {
            const response = await fetch(editing ? `/api/marteoshop/products/${encodeURIComponent(initial.productId as string)}` : "/api/marteoshop/products", {
                method: editing ? "PUT" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(publishPayload(draft)),
            });
            const result = await response.json().catch(() => ({})) as { success?: boolean; message?: string };
            if (!response.ok || !result.success) throw new Error(result.message || "პროდუქტი ვერ გამოქვეყნდა. სცადეთ ხელახლა.");
            onPublished(outOfStockSizes(draft).length === chosenStockIds(draft).length);
        } catch (cause: unknown) {
            setSaveError(cause instanceof Error ? cause.message : "კავშირი შეწყდა. სცადეთ ხელახლა.");
            setSaving(false);
        }
    }

    const empty = outOfStockSizes(draft);
    const multiColor = draft.colors.length > 1;

    return <dialog ref={dialog} onCancel={event => { event.preventDefault(); if (!picker) requestClose(); }} aria-labelledby="shop-editor-title"
        onKeyDown={event => { if (event.key === "Escape" && !picker) { event.preventDefault(); requestClose(); } }}
        className="shop-editor-dialog fixed bottom-0 left-0 right-0 top-16 z-[35] m-0 h-[calc(100dvh-4rem)] max-h-none w-auto max-w-none overflow-hidden border-0 bg-background p-0 text-text-primary lg:left-[280px]">
        <style>{`
            .shop-editor-dialog[open] { display:flex; flex-direction:column; animation:shopEditorEnter .3s cubic-bezier(.2,.8,.2,1); }
            @keyframes shopEditorEnter { from { transform:translateY(100%); opacity:.8; } to { transform:translateY(0); opacity:1; } }
            @media (prefers-reduced-motion:reduce) { .shop-editor-dialog[open] { animation:none; } }
        `}</style>
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-3 py-3 sm:px-5">
            <h2 id="shop-editor-title" className="flex items-center gap-2 text-lg font-semibold"><Icon icon="solar:shop-2-bold-duotone" className="h-6 w-6 text-accent" aria-hidden="true" />{editing ? "პროდუქტის რედაქტირება" : "პროდუქტი მაღაზიისთვის"}</h2>
            <button type="button" onClick={requestClose} aria-label="დახურვა" className="flex h-10 w-10 items-center justify-center rounded-xl border border-border"><Icon icon="solar:close-circle-linear" className="h-6 w-6" /></button>
        </div>

        {/* კომპიუტერზე ორი სვეტი: მარცხნივ ძირითადი ინფორმაცია (ადგილზე რჩება), მარჯვნივ ფერები, ფოტოები და ზომები. */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5">
            <p className="mb-3 rounded-xl bg-accent/8 px-3 py-2 text-sm text-text-secondary sm:mb-4">ცვლილებები მხოლოდ მაღაზიაში გამოჩნდება, მარაგის პროდუქტი არ იცვლება. რაოდენობა ყოველთვის მარაგიდან მოდის.</p>
            <div className="grid min-w-0 grid-cols-1 items-start gap-3 sm:gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">

            <section aria-labelledby="shop-main-title" className="grid min-w-0 gap-4 rounded-2xl border border-border bg-surface p-3 sm:grid-cols-2 sm:p-4 lg:sticky lg:top-0 lg:grid-cols-1 2xl:grid-cols-2">
                <h3 id="shop-main-title" className="flex items-center gap-2 text-sm font-semibold sm:col-span-2 lg:col-span-1 2xl:col-span-2"><Icon icon="solar:document-text-linear" className="h-5 w-5 text-accent" aria-hidden="true" />ძირითადი ინფორმაცია</h3>
                <div className="sm:col-span-2 lg:col-span-1 2xl:col-span-2">
                    <label htmlFor="shop-name" className="text-sm font-medium">სახელი</label>
                    <input id="shop-name" value={draft.name} maxLength={200} onChange={event => update({ name: event.target.value })}
                        aria-invalid={Boolean(visible.name)} aria-describedby="shop-name-error" className={`mt-1.5 ${input} ${border(visible.name)}`} />
                    <FieldError id="shop-name-error" message={visible.name} />
                </div>
                <div>
                    <label htmlFor="shop-category" className="text-sm font-medium">კატეგორია marteoShop-ში</label>
                    <select id="shop-category" value={draft.category} onChange={event => update({ category: event.target.value })}
                        aria-invalid={Boolean(visible.category)} aria-describedby="shop-category-hint shop-category-error" className={`mt-1.5 ${input} ${border(visible.category)}`}>
                        <option value="">აირჩიეთ…</option>
                        {SHOP_CATEGORIES.map(group => <optgroup key={group.key} label={group.label}>
                            {group.children.map(child => <option key={child.key} value={child.key}>{child.label}</option>)}
                        </optgroup>)}
                    </select>
                    <p id="shop-category-hint" className="mt-1 text-xs text-text-secondary">{draft.stockCategory ? `მარაგში: ${draft.stockCategory}` : "მარაგში კატეგორია მითითებული არ არის."}</p>
                    <FieldError id="shop-category-error" message={visible.category} />
                </div>
                <div>
                    <label htmlFor="shop-brand" className="text-sm font-medium">ბრენდი</label>
                    <input id="shop-brand" value={draft.noBrand ? "" : draft.brand} disabled={draft.noBrand} maxLength={120} onChange={event => update({ brand: event.target.value })}
                        aria-invalid={Boolean(visible.brand)} aria-describedby="shop-brand-error" className={`mt-1.5 ${input} ${border(visible.brand)} disabled:opacity-50`} />
                    <label className="mt-2 flex min-h-6 items-center gap-2 text-sm text-text-secondary">
                        <input type="checkbox" checked={draft.noBrand} onChange={event => update({ noBrand: event.target.checked })} className="h-4 w-4 accent-[var(--color-accent)]" />ბრენდი არ აქვს
                    </label>
                    <FieldError id="shop-brand-error" message={visible.brand} />
                </div>
                <div className="sm:col-span-2 lg:col-span-1 2xl:col-span-2">
                    <label htmlFor="shop-description" className="text-sm font-medium">აღწერა</label>
                    <textarea id="shop-description" value={draft.description} maxLength={5000} rows={8} onChange={event => update({ description: event.target.value })}
                        aria-invalid={Boolean(visible.description)} aria-describedby="shop-description-error"
                        className={`mt-1.5 w-full min-w-0 rounded-xl border bg-background px-3 py-2.5 text-[16px] outline-none focus:border-accent lg:text-sm ${border(visible.description)}`} />
                    <FieldError id="shop-description-error" message={visible.description} />
                </div>
            </section>

            <section aria-labelledby="shop-colors-title" className="min-w-0 space-y-3 sm:space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 id="shop-colors-title" className="flex items-center gap-2 text-sm font-semibold"><Icon icon="solar:pallete-2-linear" className="h-5 w-5 text-accent" aria-hidden="true" />ფერები და ზომები</h3>
                    {visible.colors && <p role="alert" className="text-xs text-danger">{visible.colors}</p>}
                </div>
                {draft.colors.map((color, index) => <article key={color.key} aria-label={`ფერი ${index + 1}`} className="min-w-0 rounded-2xl border border-border bg-surface p-3 sm:p-4">
                    <div className="flex flex-wrap items-end gap-3">
                        <div>
                            <label htmlFor={`${color.key}-hex`} className="text-sm font-medium">ფერი</label>
                            <div className={`mt-1.5 flex h-11 items-center gap-2 rounded-xl border bg-background pl-1.5 pr-3 ${border(visible[`${color.key}.hex`])}`}>
                                <input id={`${color.key}-hex`} type="color" value={isHexColor(color.hex) ? color.hex : "#cccccc"} onChange={event => updateColor(color.key, { hex: event.target.value.toLowerCase() })}
                                    aria-invalid={Boolean(visible[`${color.key}.hex`])} aria-describedby={`${color.key}-hex-error`} className="h-8 w-10 cursor-pointer rounded-lg border-0 bg-transparent p-0" />
                                <span className="font-mono text-xs text-text-secondary">{isHexColor(color.hex) ? color.hex : "არ არის არჩეული"}</span>
                            </div>
                        </div>
                        <div className="min-w-48 flex-1">
                            <label htmlFor={`${color.key}-name`} className="text-sm font-medium">ფერის სახელი</label>
                            <input id={`${color.key}-name`} value={color.name} maxLength={60} onChange={event => updateColor(color.key, { name: event.target.value })}
                                aria-invalid={Boolean(visible[`${color.key}.name`])} aria-describedby={`${color.key}-name-error`} className={`mt-1.5 ${input} ${border(visible[`${color.key}.name`])}`} />
                        </div>
                        {multiColor && <button type="button" onClick={() => removeColor(color.key)} className="delete-action inline-flex h-11 items-center gap-1.5 rounded-xl border px-3 text-sm">
                            <Icon icon="solar:trash-bin-minimalistic-linear" className="h-4 w-4" aria-hidden="true" />ფერის წაშლა
                        </button>}
                    </div>
                    <FieldError id={`${color.key}-hex-error`} message={visible[`${color.key}.hex`]} />
                    <FieldError id={`${color.key}-name-error`} message={visible[`${color.key}.name`]} />

                    <div className="mt-4">
                        <ShopColorPhotos id={`${color.key}-photos`} photos={color.photos} error={visible[`${color.key}.photos`]}
                            onChange={change => setDraft(value => ({ ...value, colors: value.colors.map(item => item.key === color.key ? { ...item, photos: change(item.photos) } : item) }))}
                            onBusyChange={busy => setUploading(color.key, busy)} />
                    </div>

                    <ul className="mt-4 space-y-3">
                        {color.sizes.map(size => {
                            const sizeError = visible[`${size.key}.size`];
                            const priceError = visible[`${size.key}.price`];
                            // ფასდაკლების შეცდომა მაშინვე ჩანს, რომ ძველ ფასზე მეტი არ დარჩეს შეუმჩნეველი.
                            const discountError = errors[`${size.key}.discount`];
                            const discounted = !discountError && size.discountPrice.trim() !== "" && size.discountPercent !== "";
                            const out = Number(size.stock.goodStock) <= 0;
                            return <li key={size.key} className="rounded-xl bg-background p-3">
                                <div className="flex flex-wrap items-start gap-3">
                                    <div className="w-32">
                                        <label htmlFor={`${size.key}-size`} className="text-xs font-medium">ზომა</label>
                                        <input id={`${size.key}-size`} value={size.noSize ? "" : size.size} disabled={size.noSize} maxLength={40} onChange={event => updateSize(color.key, size.key, { size: event.target.value })}
                                            aria-invalid={Boolean(sizeError)} aria-describedby={`${size.key}-size-error`} className={`mt-1 ${input} bg-surface ${border(sizeError)} disabled:opacity-50`} />
                                        <label className="mt-1.5 flex items-center gap-2 text-xs text-text-secondary">
                                            <input type="checkbox" checked={size.noSize} onChange={event => updateSize(color.key, size.key, { noSize: event.target.checked })} className="h-4 w-4 accent-[var(--color-accent)]" />ზომა არ აქვს
                                        </label>
                                    </div>
                                    <div className="w-28">
                                        <label htmlFor={`${size.key}-price`} className="text-xs font-medium">ფასი, ₾</label>
                                        <input id={`${size.key}-price`} inputMode="decimal" value={size.price} onChange={event => updatePrice(color.key, size.key, "price", event.target.value)}
                                            aria-invalid={Boolean(priceError)} aria-describedby={`${size.key}-price-error`} className={`mt-1 ${input} bg-surface ${border(priceError)}`} />
                                    </div>
                                    <div className="w-36">
                                        <label htmlFor={`${size.key}-discount`} className="text-xs font-medium">ფასდაკლებული ფასი, ₾</label>
                                        <input id={`${size.key}-discount`} inputMode="decimal" value={size.discountPrice} placeholder="არ არის" onChange={event => updatePrice(color.key, size.key, "discountPrice", event.target.value)}
                                            aria-invalid={Boolean(discountError)} aria-describedby={`${size.key}-discount-note`} className={`mt-1 ${input} bg-surface ${border(discountError)}`} />
                                    </div>
                                    <div className="w-24">
                                        <label htmlFor={`${size.key}-percent`} className="text-xs font-medium">ფასდაკლება, %</label>
                                        <input id={`${size.key}-percent`} inputMode="decimal" value={size.discountPercent} placeholder="—" onChange={event => updatePrice(color.key, size.key, "discountPercent", event.target.value)}
                                            aria-invalid={Boolean(discountError)} aria-describedby={`${size.key}-discount-note`} className={`mt-1 ${input} bg-surface ${border(discountError)}`} />
                                    </div>
                                    <div className="min-w-40 flex-1">
                                        <p className="text-xs font-medium">მარაგი</p>
                                        <p className={`mt-1 flex h-11 items-center gap-1.5 text-sm font-medium ${out ? "text-warning" : "text-success"}`}>
                                            <Icon icon={out ? "solar:danger-triangle-linear" : "solar:box-linear"} className="h-4 w-4" aria-hidden="true" />
                                            {out ? "მარაგში არ არის" : `${size.stock.goodStock} ${size.stock.unit ?? "ცალი"}`}
                                        </p>
                                        <p className="break-words text-xs text-text-secondary">{[size.stock.sku, size.stock.color, size.stock.size].filter(Boolean).join(" · ")}</p>
                                    </div>
                                    {color.sizes.length > 1 && <button type="button" onClick={() => removeSize(color.key, size.key)} aria-label="ზომის წაშლა" className="delete-action mt-5 flex h-11 w-11 items-center justify-center rounded-xl border">
                                        <Icon icon="solar:trash-bin-minimalistic-linear" className="h-5 w-5" />
                                    </button>}
                                </div>
                                <FieldError id={`${size.key}-size-error`} message={sizeError} />
                                <FieldError id={`${size.key}-price-error`} message={priceError} />
                                {discountError ? <FieldError id={`${size.key}-discount-note`} message={discountError} />
                                    : discounted && <p id={`${size.key}-discount-note`} className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-text-secondary">
                                        <Icon icon="solar:tag-price-linear" className="h-4 w-4 text-success" aria-hidden="true" />
                                        ფასდაკლებულია: <s>{size.price.trim().replace(",", ".")} ₾</s>
                                        <span className="font-semibold text-text-primary">{size.discountPrice.trim().replace(",", ".")} ₾</span>
                                        <span className="rounded-md bg-success/10 px-1.5 py-0.5 font-semibold text-success">−{size.discountPercent}%</span>
                                    </p>}
                            </li>;
                        })}
                    </ul>
                    <button type="button" onClick={() => setPicker({ type: "size", colorKey: color.key })} className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl border border-accent/40 px-3 text-sm font-medium text-accent hover:bg-accent/5">
                        <Icon icon="solar:ruler-linear" className="h-4 w-4" aria-hidden="true" />ამ ფერის სხვა ზომა
                    </button>
                </article>)}
                <button type="button" onClick={() => setPicker({ type: "color" })} className="inline-flex h-11 items-center gap-2 rounded-xl border border-accent/40 px-4 text-sm font-medium text-accent hover:bg-accent/5">
                    <Icon icon="solar:pallete-2-linear" className="h-5 w-5" aria-hidden="true" />ამ პროდუქტის სხვა ფერი
                </button>
            </section>
            </div>
        </div>

        <div className="shrink-0 space-y-3 border-t border-border bg-surface px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-5">
            {confirmEmpty && <div role="alert" className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm">
                <p className="font-medium">{empty.length === chosenStockIds(draft).length ? "ეს პროდუქტი მარაგში არ არის." : "ზოგი ვარიანტი მარაგში არ არის."}</p>
                <p className="mt-1 text-text-secondary">{empty.length === chosenStockIds(draft).length
                    ? "მაღაზიაში ავტომატურად დაიმალება და გამოჩნდება, როცა მარაგი შემოვა."
                    : "ეს ვარიანტები მაღაზიაში გაფერმკრთალებული იქნება, სანამ მარაგი არ შემოვა."}</p>
                <p className="mt-2 text-text-secondary">დააჭირეთ „{editing ? "ცვლილებების შენახვას" : "გამოქვეყნებას"}“ კიდევ ერთხელ, თუ მაინც გსურთ.</p>
            </div>}
            {saveError && <p role="alert" className="rounded-xl bg-danger/10 p-3 text-sm text-danger">{saveError}</p>}
            {showErrors && Object.keys(errors).length > 0 && <p role="alert" className="text-sm text-danger">შეავსეთ წითლად მონიშნული ველები.</p>}
            <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={requestClose} disabled={saving} className="h-11 rounded-xl border border-border px-4 text-sm font-medium disabled:opacity-50">გაუქმება</button>
                <button type="button" onClick={() => void publish()} disabled={uploading || saving} className="inline-flex h-11 items-center gap-2 rounded-xl bg-success px-5 text-sm font-semibold text-white disabled:opacity-50">
                    <Icon icon={uploading || saving ? "solar:refresh-linear" : "solar:upload-linear"} className={`h-5 w-5 ${uploading || saving ? "animate-spin" : ""}`} aria-hidden="true" />{saving ? (editing ? "ინახება…" : "ქვეყნდება…") : uploading ? "ფოტოები იტვირთება…" : editing ? "ცვლილებების შენახვა" : "გამოქვეყნება"}
                </button>
            </div>
        </div>

        {picker && <ShopStockPicker
            title={picker.type === "color" ? "სხვა ფერი მარაგიდან" : "სხვა ზომა მარაგიდან"}
            allowMaterials={allowMaterials}
            lockedKind={draft.kind}
            editingId={draft.productId}
            preferName={draft.stockName}
            excludeIds={chosenStockIds(draft)}
            close={() => setPicker(null)}
            choose={item => {
                setDraft(value => picker.type === "color" ? addColorFromStock(value, item) : addSizeFromStock(value, picker.colorKey, item));
                setPicker(null);
                setConfirmEmpty(false);
            }}
        />}
    </dialog>;
}
