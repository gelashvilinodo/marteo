"use client";

import { useRef, useState } from "react";
import { Icon } from "@iconify/react";
import type { ShopPageColor, ShopPageProduct } from "@/lib/marteoshop/product-page";

const money = (value: string) => `${Number(value).toLocaleString("ka-GE", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ₾`;
const inStock = (stock: string) => Number(stock) > 0;
const colorHasStock = (color: ShopPageColor) => color.sizes.some(size => inStock(size.stock));
// ფერზე გადასვლისას პირველი ზომა, რომელსაც მარაგი აქვს.
const arrow = (side: string) =>
    `absolute top-1/2 ${side} flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#0f1c2e] shadow-md transition hover:bg-white`;
const firstSize = (color: ShopPageColor) => (color.sizes.find(size => inStock(size.stock)) ?? color.sizes[0]).id;

/** ფოტოები, ფერისა და ზომის არჩევა. ამოწურული ფერი გაფერმკრთალებულია, ამოწურული ზომა — გადახაზული. */
export default function ShopProductView({ product }: { product: ShopPageProduct }) {
    const startColor = product.colors.find(colorHasStock) ?? product.colors[0];
    const [colorId, setColorId] = useState(startColor.id);
    const [sizeId, setSizeId] = useState(firstSize(startColor));
    const [photoIndex, setPhotoIndex] = useState(0);
    const [quantity, setQuantity] = useState(1);

    const color = product.colors.find(item => item.id === colorId) ?? startColor;
    const variant = color.sizes.find(item => item.id === sizeId) ?? color.sizes[0];
    const stock = Number(variant.stock);
    const unit = product.unit ?? "ცალი";
    const swipeStart = useRef<number | null>(null);
    // ბოლოდან პირველზე და პირველიდან ბოლოზე გადადის.
    const showPhoto = (index: number) => setPhotoIndex((index + color.photos.length) % color.photos.length);
    // ზომის არჩევანი მხოლოდ მაშინ ჩანს, როცა ფერს ზომები აქვს („ზომა არ აქვს“ — ერთი ვარიანტი ზომის გარეშე).
    const showSizes = color.sizes.some(item => item.size);

    function pickColor(next: ShopPageColor) {
        setColorId(next.id);
        setSizeId(firstSize(next));
        setPhotoIndex(0);
        setQuantity(1);
    }

    const stockText = stock <= 0 ? (showSizes ? "ეს ზომა ამ ფერში ამოიწურა" : "ეს ფერი ამოიწურა")
        : stock <= 2 ? `დარჩა მხოლოდ ${stock} ${unit}` : "მარაგშია";
    const stockClass = stock <= 0 ? "text-danger" : stock <= 2 ? "text-warning" : "text-success";

    return <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-10">
        <section aria-label="ფოტოები" className="min-w-0 space-y-3">
            <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-border bg-white"
                aria-roledescription="carousel" aria-label={`${product.name} — ${color.name}`}
                onPointerDown={event => { swipeStart.current = event.clientX; }}
                onPointerUp={event => {
                    const start = swipeStart.current;
                    swipeStart.current = null;
                    if (start === null || Math.abs(event.clientX - start) < 40) return;
                    showPhoto(photoIndex + (event.clientX < start ? 1 : -1));
                }}
                onPointerCancel={() => { swipeStart.current = null; }}>
                {/* ფოტოები ერთ ზოლზეა და ზოლი გადასრიალდება; ფერის შეცვლისას ზოლი თავიდან იწყება. */}
                <div key={color.id} className="flex h-full touch-pan-y transition-transform duration-300 ease-out motion-reduce:transition-none"
                    style={{ transform: `translateX(-${photoIndex * 100}%)` }}>
                    {color.photos.map((url, index) => <div key={url} className="relative h-full w-full shrink-0" aria-hidden={index !== photoIndex}>
                        {/* სრული ფოტო: მინიატურა დიდ ზომაზე ბუნდოვანია. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={url} alt={`${product.name} — ${color.name}, ფოტო ${index + 1}`} draggable={false} decoding="async"
                            loading={index === 0 ? "eager" : "lazy"} className="absolute inset-0 h-full w-full select-none object-cover" />
                    </div>)}
                </div>
                {color.photos.length > 1 && <>
                    <button type="button" onClick={() => showPhoto(photoIndex - 1)} aria-label="წინა ფოტო" className={arrow("left-3")}>
                        <Icon icon="solar:alt-arrow-left-linear" className="h-6 w-6" aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => showPhoto(photoIndex + 1)} aria-label="შემდეგი ფოტო" className={arrow("right-3")}>
                        <Icon icon="solar:alt-arrow-right-linear" className="h-6 w-6" aria-hidden="true" />
                    </button>
                    <span aria-live="polite" className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-2.5 py-0.5 text-xs font-medium text-white">
                        {photoIndex + 1} / {color.photos.length}
                    </span>
                </>}
            </div>
            {color.photos.length > 1 && <ul className="grid grid-cols-5 gap-2 sm:gap-3">
                {color.photos.map((url, index) => <li key={url}>
                    <button type="button" onClick={() => setPhotoIndex(index)} aria-label={`ფოტო ${index + 1}`} aria-pressed={index === photoIndex}
                        className={`relative block aspect-square w-full overflow-hidden rounded-xl border-2 bg-white transition ${index === photoIndex ? "border-primary" : "border-transparent hover:border-border"}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={url} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                    </button>
                </li>)}
            </ul>}
        </section>

        <section aria-label="პროდუქტი" className="flex min-w-0 flex-col gap-6">
            <a href={product.businessSlug ? `/shop/${product.businessSlug}` : "/shop"} className="flex items-center gap-3 self-start rounded-xl hover:text-accent">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {product.businessLogoUrl ? <img src={product.businessLogoUrl} alt="" className="h-full w-full object-contain" />
                        : <Icon icon="solar:shop-2-linear" className="h-5 w-5 text-text-secondary" aria-hidden="true" />}
                </span>
                <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{product.businessName}</span>
                    <span className="block text-xs text-text-secondary">ყველა პროდუქტი →</span>
                </span>
            </a>

            <div>
                <h1 className="break-words text-2xl font-bold leading-tight sm:text-3xl">{product.name}</h1>
                <p className="mt-2 text-2xl font-bold text-[var(--shop-price,var(--color-text-primary))]">{money(variant.price)}</p>
            </div>

            <fieldset>
                <legend className="text-sm font-semibold">ფერი: <span className="font-normal text-text-secondary">{color.name}</span></legend>
                <div className="mt-3 flex flex-wrap gap-2.5">
                    {product.colors.map(item => {
                        const available = colorHasStock(item);
                        return <button key={item.id} type="button" onClick={() => pickColor(item)} aria-pressed={item.id === color.id}
                            aria-label={available ? item.name : `${item.name} (მარაგში არ არის)`} title={available ? item.name : `${item.name} — მარაგში არ არის`}
                            className={`h-11 w-11 rounded-full border-2 bg-surface p-[3px] transition ${item.id === color.id ? "border-primary" : "border-border hover:border-accent"} ${available ? "" : "opacity-35"}`}>
                            <span className="block h-full w-full rounded-full border border-black/10" style={{ backgroundColor: item.hex }} />
                        </button>;
                    })}
                </div>
            </fieldset>

            <fieldset>
                {showSizes && <>
                    <legend className="text-sm font-semibold">ზომა</legend>
                    <div className="mt-3 flex flex-wrap gap-2">
                        {color.sizes.map(item => {
                            const available = inStock(item.stock);
                            const selected = item.id === variant.id;
                            return <button key={item.id} type="button" disabled={!available} aria-pressed={selected}
                                onClick={() => { setSizeId(item.id); setQuantity(1); }}
                                className={`h-11 min-w-14 rounded-xl border px-3 text-sm font-semibold transition ${selected ? "border-primary bg-primary text-[var(--shop-on-primary,#fff)]"
                                    : available ? "border-border bg-surface hover:border-accent" : "cursor-not-allowed border-dashed border-border bg-background text-text-secondary line-through"}`}>
                                {item.size ?? "—"}
                            </button>;
                        })}
                    </div>
                </>}
                <p role="status" className={`text-sm ${showSizes ? "mt-3" : ""} ${stockClass}`}>{stockText}</p>
            </fieldset>

            <div className="flex flex-wrap gap-3">
                <div className="flex items-center rounded-xl border border-border bg-surface">
                    <button type="button" aria-label="რაოდენობის შემცირება" disabled={quantity <= 1} onClick={() => setQuantity(value => Math.max(1, value - 1))}
                        className="flex h-12 w-11 items-center justify-center text-xl disabled:opacity-30">−</button>
                    <span aria-live="polite" className="min-w-7 text-center font-semibold">{quantity}</span>
                    <button type="button" aria-label="რაოდენობის გაზრდა" disabled={quantity >= stock} onClick={() => setQuantity(value => Math.min(Math.floor(stock), value + 1))}
                        className="flex h-12 w-11 items-center justify-center text-xl disabled:opacity-30">+</button>
                </div>
                {/* კალათა შემდეგი ეტაპია; ღილაკი ჯერ მხოლოდ ადგილს იკავებს. */}
                <button type="button" disabled title="კალათა მალე დაემატება"
                    className="h-12 flex-1 basis-52 rounded-xl bg-primary text-base font-semibold text-[var(--shop-on-primary,#fff)] disabled:cursor-not-allowed disabled:opacity-50">
                    {stock <= 0 ? "მარაგში არ არის" : "კალათაში დამატება"}
                </button>
            </div>
        </section>
    </div>;
}
