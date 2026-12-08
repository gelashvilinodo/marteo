"use client";

import { useRef, useState, type ReactNode } from "react";
import { Icon } from "@iconify/react";
import { useShopBag } from "@/components/shop/ShopBag";
import type { ShopPageColor, ShopPageProduct } from "@/lib/marteoshop/product-page";

const money = (value: string | number) => `${Number(value).toLocaleString("ka-GE", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ₾`;
const inStock = (stock: string) => Number(stock) > 0;
const colorHasStock = (color: ShopPageColor) => color.sizes.some(size => inStock(size.stock));
const arrow = (side: string) =>
    `absolute top-1/2 ${side} hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#0f1c2e] shadow-md transition hover:bg-white lg:flex`;
// ფერზე გადასვლისას პირველი ზომა, რომელსაც მარაგი აქვს.
const firstSize = (color: ShopPageColor) => (color.sizes.find(size => inStock(size.stock)) ?? color.sizes[0]).id;

/**
 * ფოტოები, ფერისა და ზომის არჩევა. ამოწურული ფერი გაფერმკრთალებულია, ამოწურული ზომა — გადახაზული.
 * ტელეფონზე (lg-მდე) სხვა განლაგებაა: ფოტოს ქვეშ წერტილები, სახელის გვერდით გული (კატეგორია ლაიმისფერ გზის ზოლშია), მაღაზიის ზოლი,
 * ზომა და რაოდენობა ერთ ხაზზე, ქვემოთ კი ფასის ზოლი — ფასი, კალათა და ლაიმისფერი „ყიდვა“.
 * children — აღწერა და დეტალები. ფასის ზოლი მათ შემდეგ დგას (sticky bottom): გადახვევისას ეკრანის ბოლოს მიჰყვება,
 * აღწერის ბოლოს თავის ადგილზე ჩერდება („ამავე მაღაზიიდან“ მის ქვემოთაა), ზემოთ ასვლისას ისევ ეკრანის ბოლოს ებმება.
 */
export default function ShopProductView({ product, children }: { product: ShopPageProduct; children?: ReactNode }) {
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
    const { isFavorite, toggleFavorite, addToCart, notify } = useShopBag();
    const favorite = isFavorite(product.id);
    const shopHref = product.businessSlug ? `/shop/${product.businessSlug}` : "/shop";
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

    // კალათა და შენახვა: ეკრანი მაშინვე იცვლება (ShopBag); შეუსვლელს შესვლის ფანჯარა ეხსნება.
    const addSelected = () => void addToCart(variant.id, quantity).then(saved => { if (saved) notify("კალათაში დაემატა"); });
    // TODO: ერთი პროდუქტის ყიდვის გვერდი (კალათის გვერდის ავლით) — შემდეგი ეტაპი. „ყიდვა“ კალათას არ ეხება.
    const buyNow = () => notify("პირდაპირი ყიდვა მალე დაემატება");

    const stockText = stock <= 0 ? (showSizes ? "ეს ზომა ამ ფერში ამოიწურა" : "ეს ფერი ამოიწურა")
        : stock <= 2 ? `დარჩა მხოლოდ ${stock} ${unit}` : "მარაგშია";
    const stockClass = stock <= 0 ? "text-danger" : stock <= 2 ? "text-warning" : "text-success";

    const heartButton = (extra: string) => <button type="button" onClick={() => toggleFavorite(product.id)} aria-pressed={favorite}
        aria-label={favorite ? "შენახულიდან ამოღება" : "შენახვა"} title={favorite ? "შენახულიდან ამოღება" : "შენახვა"}
        className={`${extra} shrink-0 items-center justify-center border transition ${favorite ? "border-[#0f1c2e] bg-[#0f1c2e] text-[var(--shop-logo)] dark:border-[var(--shop-logo)]" : "border-border bg-surface hover:border-primary hover:text-accent"}`}>
        <Icon key={favorite ? "on" : "off"} icon={favorite ? "solar:heart-bold" : "solar:heart-linear"} className={`h-6 w-6 ${favorite ? "shop-heart-pop" : ""}`} aria-hidden="true" />
    </button>;

    const stepper = (height: string) => <div className="flex items-center rounded-xl border border-border bg-surface">
        <button type="button" aria-label="რაოდენობის შემცირება" disabled={quantity <= 1} onClick={() => setQuantity(value => Math.max(1, value - 1))}
            className={`flex ${height} w-10 items-center justify-center text-xl disabled:opacity-30 lg:w-11`}>−</button>
        <span aria-live="polite" className="min-w-7 text-center font-semibold">{quantity}</span>
        <button type="button" aria-label="რაოდენობის გაზრდა" disabled={quantity >= stock} onClick={() => setQuantity(value => Math.min(Math.floor(stock), value + 1))}
            className={`flex ${height} w-10 items-center justify-center text-xl disabled:opacity-30 lg:w-11`}>+</button>
    </div>;

    return <div>
        <div className="mt-1 grid gap-5 lg:mt-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-10">
            <section aria-label="ფოტოები" className="min-w-0 space-y-3">
                <div className="relative aspect-square w-full overflow-hidden rounded-3xl bg-white lg:rounded-2xl lg:border lg:border-border"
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
                        <span aria-live="polite" className="absolute bottom-3 left-1/2 hidden -translate-x-1/2 rounded-full bg-black/55 px-2.5 py-0.5 text-xs font-medium text-white lg:block">
                            {photoIndex + 1} / {color.photos.length}
                        </span>
                    </>}
                </div>
                {/* ტელეფონზე: წერტილები ფოტოს ქვეშ (აქტიური — გრძელი). */}
                {color.photos.length > 1 && <div className="flex justify-center gap-1 lg:hidden">
                    {color.photos.map((url, index) => <button key={url} type="button" onClick={() => setPhotoIndex(index)}
                        aria-label={`ფოტო ${index + 1}`} aria-current={index === photoIndex}
                        className="flex h-6 items-center px-0.5">
                        <span className={`block h-2 rounded-full transition-all duration-300 ${index === photoIndex ? "w-7 bg-[#0f1c2e] dark:bg-[var(--shop-logo)]" : "w-2 bg-text-secondary/30"}`} />
                    </button>)}
                </div>}
                {color.photos.length > 1 && <ul className="hidden grid-cols-5 gap-3 lg:grid">
                    {color.photos.map((url, index) => <li key={url}>
                        <button type="button" onClick={() => setPhotoIndex(index)} aria-label={`ფოტო ${index + 1}`} aria-pressed={index === photoIndex}
                            className={`relative block aspect-square w-full overflow-hidden rounded-xl border-2 bg-white transition ${index === photoIndex ? "border-primary" : "border-transparent hover:border-border"}`}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={url} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                        </button>
                    </li>)}
                </ul>}
            </section>

            <section aria-label="პროდუქტი" className="flex min-w-0 flex-col gap-5 lg:gap-6">
                {/* დიდ ეკრანზე მაღაზია სახელის ზემოთაა; ტელეფონზე — სახელის ქვემოთ, ცალკე ზოლად. */}
                <a href={shopHref} className="hidden items-center gap-3 self-start rounded-xl hover:text-accent lg:flex">
                    <ShopLogo url={product.businessLogoUrl} />
                    <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{product.businessName}</span>
                        <span className="block text-xs text-text-secondary">ყველა პროდუქტი →</span>
                    </span>
                </a>

                <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                        <h1 className="break-words text-2xl font-bold leading-tight sm:text-3xl">{product.name}</h1>
                        <p className="mt-2 hidden text-2xl font-bold text-[var(--shop-price,var(--color-text-primary))] lg:block">{money(variant.price)}</p>
                    </div>
                    {heartButton("mt-1 flex h-12 w-12 rounded-full shadow-sm lg:hidden")}
                </div>

                <div className="flex items-center gap-3 lg:hidden">
                    <a href={shopHref} className="flex min-w-0 flex-1 items-center gap-3">
                        <ShopLogo url={product.businessLogoUrl} />
                        <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold">{product.businessName}</span>
                            <span className="block text-xs text-text-secondary">მაღაზია</span>
                        </span>
                    </a>
                    <a href={shopHref} className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#0f1c2e] px-4 text-sm font-semibold text-white dark:bg-white/10">
                        <Icon icon="solar:shop-2-linear" className="h-4 w-4 text-[var(--shop-logo)]" aria-hidden="true" />
                        ყველა პროდუქტი
                    </a>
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

                {/* ტელეფონზე ზომა და რაოდენობა ერთ ხაზზეა; დიდ ეკრანზე რაოდენობა ღილაკებთანაა. */}
                <div className="flex items-start gap-3">
                    <fieldset className="min-w-0 flex-1">
                        {showSizes && <>
                            <legend className="text-sm font-semibold">ზომა</legend>
                            <div className="mt-3 flex flex-wrap gap-2">
                                {color.sizes.map(item => {
                                    const available = inStock(item.stock);
                                    const selected = item.id === variant.id;
                                    return <button key={item.id} type="button" disabled={!available} aria-pressed={selected}
                                        onClick={() => { setSizeId(item.id); setQuantity(1); }}
                                        className={`h-11 min-w-11 rounded-xl border px-3 text-sm font-semibold transition lg:min-w-14 ${selected ? "border-primary bg-primary text-[var(--shop-on-primary,#fff)]"
                                            : available ? "border-border bg-surface hover:border-accent" : "cursor-not-allowed border-dashed border-border bg-background text-text-secondary line-through"}`}>
                                        {item.size ?? "—"}
                                    </button>;
                                })}
                            </div>
                        </>}
                        <p role="status" className={`text-sm ${showSizes ? "mt-3" : "mt-8 lg:mt-0"} ${stockClass}`}>{stockText}</p>
                    </fieldset>
                    <div className="shrink-0 lg:hidden">
                        <p className="text-right text-sm font-semibold">რაოდენობა</p>
                        <div className="mt-3">{stepper("h-11")}</div>
                    </div>
                </div>

                <div className="hidden flex-wrap gap-3 lg:flex">
                    {stepper("h-12")}
                    <button type="button" disabled={stock <= 0} onClick={addSelected}
                        className="flex h-12 flex-1 basis-52 items-center justify-center gap-2 rounded-xl bg-primary text-base font-semibold text-[var(--shop-on-primary,#fff)] transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50">
                        {stock > 0 && <Icon icon="solar:cart-plus-linear" className="h-5 w-5" aria-hidden="true" />}
                        {stock <= 0 ? "მარაგში არ არის" : "კალათაში დამატება"}
                    </button>
                    {heartButton("flex h-12 w-12 rounded-xl")}
                </div>
            </section>
        </div>

        {children}

        {/* ტელეფონის ფასის ზოლი: აღწერამდე ეკრანის ბოლოს ეკვრის, აღწერის შემდეგ თავის ადგილზე რჩება. ფასი × რაოდენობა, კალათა (ნავი, მხოლოდ ხატულა) და პირდაპირი ყიდვა (ლაიმი). */}
        <div className="shop-buy-bar sticky bottom-0 z-[5] -mx-1 mt-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
            <div className="mx-auto flex max-w-xl items-center gap-2 rounded-[1.75rem] border border-border bg-surface/95 p-2 pl-5 shadow-[0_-4px_30px_rgba(15,28,46,0.15)] backdrop-blur">
                <div className="min-w-0 flex-1">
                    <p className="text-xs text-text-secondary">სულ ფასი</p>
                    <p className="truncate text-xl font-bold text-[var(--shop-price,var(--color-text-primary))]">{money(Number(variant.price) * quantity)}</p>
                </div>
                <button type="button" disabled={stock <= 0} onClick={addSelected} aria-label="კალათაში დამატება" title="კალათაში დამატება"
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0f1c2e] text-white transition hover:bg-[#16263c] disabled:opacity-40 dark:bg-white/10">
                    <Icon icon="solar:cart-plus-linear" className="h-6 w-6" aria-hidden="true" />
                </button>
                <button type="button" disabled={stock <= 0} onClick={buyNow}
                    className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--shop-logo)] px-6 text-base font-bold text-[var(--shop-on-primary)] transition hover:brightness-95 disabled:opacity-40">
                    <Icon icon="solar:bag-check-linear" className="h-5 w-5" aria-hidden="true" />
                    {stock <= 0 ? "ამოიწურა" : "ყიდვა"}
                </button>
            </div>
        </div>
    </div>;
}

function ShopLogo({ url }: { url: string | null }) {
    return <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt="" className="h-full w-full object-contain" />
            : <Icon icon="solar:shop-2-linear" className="h-5 w-5 text-text-secondary" aria-hidden="true" />}
    </span>;
}
