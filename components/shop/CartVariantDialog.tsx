"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import type { ShopCartLine, ShopCartOption } from "@/lib/marteoshop/bag";
import AnimatedPrice from "@/components/shop/AnimatedPrice";
import { money } from "@/lib/marteoshop/money";

const inStock = (option: ShopCartOption) => Number(option.stock) >= 1;

/** ამ ხაზს აქვს სხვა ფერი ან ზომა, რომელზეც გადასვლა შეიძლება (მარაგით). */
export function hasOtherVariants(line: ShopCartLine) {
    return !line.hidden && line.options.some(option => option.id !== line.variantId && inStock(option));
}

/**
 * კალათის ხაზის ფერისა და ზომის შეცვლა ერთ ფანჯარაში. მიმდინარე ვარიანტი უკვე მონიშნულია;
 * ამოწურული ფერი ფერმკრთალია, ამოწურული ზომა გადახაზული. „შენახვა“ ხაზს ანაცვლებს, ახალს არ ამატებს.
 * ტელეფონზე ქვემოდან ამოდის, დიდ ეკრანზე შუაშია.
 */
export default function CartVariantDialog({ line, onClose, onSave }: {
    line: ShopCartLine; onClose: () => void; onSave: (variantId: string) => void;
}) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const [selectedId, setSelectedId] = useState(line.variantId);
    const selected = line.options.find(option => option.id === selectedId) ?? line.options[0];

    const colors = [...new Map(line.options.map(option => [option.color, option.hex])).entries()];
    const sizes = line.options.filter(option => option.color === selected.color);
    const showSizes = sizes.some(option => option.size);
    const colorInStock = (name: string) => line.options.some(option => option.color === name && inStock(option));
    const changed = selected.id !== line.variantId;
    const canSave = changed && inStock(selected);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        dialog.showModal();
        const root = document.getElementById("shop-scroll") ?? document.documentElement;
        const previous = root.style.overflow;
        root.style.overflow = "hidden";
        return () => { root.style.overflow = previous; };
    }, []);

    /** ფერის შეცვლისას იგივე ზომა რჩება, თუ ამ ფერში მარაგშია; თუ არა — პირველი მარაგიანი ზომა. */
    function pickColor(name: string) {
        const ofColor = line.options.filter(option => option.color === name);
        const next = ofColor.find(option => option.size === selected.size && inStock(option)) ?? ofColor.find(inStock) ?? ofColor[0];
        setSelectedId(next.id);
    }

    const close = () => dialogRef.current?.close();
    const stock = Math.floor(Number(selected.stock));

    return <dialog ref={dialogRef} onClose={onClose} aria-labelledby={`edit-${line.variantId}`}
        onClick={event => { if (event.target === dialogRef.current) close(); }}
        className="shop-sheet shop-sheet-up m-auto mb-0 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-border bg-surface p-0 text-text-primary shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm sm:mb-auto sm:w-[calc(100%-2rem)] sm:rounded-[28px]">
        <div className="relative px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] pt-3 sm:px-7 sm:pb-6 sm:pt-6">
            <span aria-hidden="true" className="mx-auto mb-3 block h-1.5 w-10 rounded-full bg-black/15 dark:bg-white/20 sm:hidden" />
            <button type="button" onClick={close} aria-label="დახურვა"
                className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full text-text-secondary transition hover:bg-black/5 dark:hover:bg-white/10">
                <Icon icon="solar:close-circle-linear" className="h-6 w-6" aria-hidden="true" />
            </button>

            <div className="flex gap-4 pr-10">
                <div className="relative aspect-square w-20 shrink-0 overflow-hidden rounded-[16px] bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {selected.photoUrl ? <img key={selected.photoUrl} src={selected.photoUrl} alt="" className="shop-toast absolute inset-0 h-full w-full object-cover" />
                        : <span className="absolute inset-0 flex items-center justify-center bg-background"><Icon icon="solar:gallery-linear" className="h-7 w-7 text-text-secondary opacity-40" /></span>}
                </div>
                <div className="min-w-0 py-1">
                    <h2 id={`edit-${line.variantId}`} className="line-clamp-2 font-bold leading-snug">{line.productName}</h2>
                    <p className="mt-1 flex items-baseline gap-2 text-xl font-bold text-[var(--shop-price,var(--color-text-primary))]">
                        <AnimatedPrice value={Number(selected.price)} />
                        {selected.oldPrice && <s className="text-sm font-medium text-text-secondary">{money(selected.oldPrice)}</s>}
                    </p>
                </div>
            </div>

            <fieldset className="mt-5">
                <legend className="text-sm font-semibold">ფერი: <span className="font-normal text-text-secondary">{selected.color}</span></legend>
                <div className="mt-3 flex flex-wrap gap-2.5">
                    {colors.map(([name, hex]) => {
                        const available = colorInStock(name);
                        return <button key={name} type="button" onClick={() => pickColor(name)} disabled={!available}
                            aria-pressed={name === selected.color} aria-label={available ? name : `${name} — მარაგში არ არის`} title={available ? name : `${name} — მარაგში არ არის`}
                            className={`h-11 w-11 rounded-full border-2 bg-surface p-[3px] transition disabled:cursor-not-allowed disabled:opacity-35 ${name === selected.color ? "border-primary" : "border-border hover:border-accent"}`}>
                            <span className="block h-full w-full rounded-full border border-black/10" style={{ backgroundColor: hex }} />
                        </button>;
                    })}
                </div>
            </fieldset>

            {showSizes && <fieldset className="mt-5">
                <legend className="text-sm font-semibold">ზომა</legend>
                <div className="mt-3 flex flex-wrap gap-2">
                    {sizes.map(option => {
                        const available = inStock(option);
                        return <button key={option.id} type="button" onClick={() => setSelectedId(option.id)} disabled={!available}
                            aria-pressed={option.id === selected.id} aria-label={available ? option.size ?? "ზომის გარეშე" : `${option.size} — მარაგში არ არის`}
                            className={`h-11 min-w-14 rounded-xl border px-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:text-text-secondary disabled:line-through disabled:opacity-50 ${option.id === selected.id ? "border-primary bg-primary text-[var(--shop-on-primary,#fff)]" : "border-border bg-surface hover:border-accent"}`}>
                            {option.size ?? "—"}
                        </button>;
                    })}
                </div>
            </fieldset>}

            <p className="mt-4 min-h-5 text-sm text-text-secondary">
                {!changed ? "ახლა კალათაში ეს არის." : stock <= 2 ? <span className="font-medium text-danger">დარჩა მხოლოდ {stock}</span> : "მარაგშია"}
            </p>

            <div className="mt-3 flex gap-2">
                <button type="button" onClick={close}
                    className="h-12 flex-1 rounded-full border border-border font-semibold transition hover:bg-black/5 dark:hover:bg-white/10">გაუქმება</button>
                <button type="button" disabled={!canSave} onClick={() => onSave(selected.id)}
                    className="flex h-12 flex-[2] items-center justify-center gap-2 rounded-full bg-primary font-semibold text-[var(--shop-on-primary,#fff)] transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-primary">
                    <Icon icon="solar:check-circle-linear" className="h-5 w-5" aria-hidden="true" />შენახვა
                </button>
            </div>
        </div>
    </dialog>;
}
