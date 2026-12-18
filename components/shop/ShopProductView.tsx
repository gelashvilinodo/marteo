"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@iconify/react";
import { useShopBag } from "@/components/shop/ShopBag";
import { useShopAuth } from "@/components/shop/ShopAuth";
import AnimatedPrice from "@/components/shop/AnimatedPrice";
import ShopDescription from "@/components/shop/ShopDescription";
import type { ShopPageColor, ShopPageProduct } from "@/lib/marteoshop/product-page";
import { money } from "@/lib/marteoshop/money";

const inStock = (stock: string) => Number(stock) > 0;
const colorHasStock = (color: ShopPageColor) => color.sizes.some(size => inStock(size.stock));
// ფოტოების ისრები (დიდ ეკრანზე) და უკან დაბრუნება (ტელეფონზე) — ლაიმისფერი მრგვალი ღილაკები ფოტოზე.
const limeRound = "flex h-11 w-11 items-center justify-center rounded-full bg-[var(--shop-logo)] text-[var(--shop-on-primary)] shadow-[0_4px_14px_rgba(15,28,46,0.25)] transition hover:brightness-95 active:scale-90 motion-reduce:transition-none";
const arrow = (side: string) => `${limeRound} absolute top-1/2 ${side} z-10 hidden -translate-y-1/2 lg:flex`;
// ფერზე გადასვლისას პირველი ზომა, რომელსაც მარაგი აქვს.
const firstSize = (color: ShopPageColor) => (color.sizes.find(size => inStock(size.stock)) ?? color.sizes[0]).id;
// ტანსაცმლის ასოებიანი ზომები რიგით. თუ პროდუქტის ყველა ზომა ასეთია, ვაჩვენებთ მინიმუმ S–XL-ს.
const LETTER_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"];
const sizeKey = (size: string) => size.trim().toUpperCase().replace(/^2XL$/, "XXL").replace(/^3XL$/, "XXXL");

/**
 * ზომების ხაზი არჩეული ფერისთვის: ფერის ვარიანტები + ის ზომები, რაც ამ ფერს არ აქვს (variant: null — გადახაზული).
 * ასოებიანი ზომებისთვის — სრული რიგი S-დან XL-მდე (ან უფრო ფართო, თუ პროდუქტს აქვს); სხვა ზომებისთვის —
 * პროდუქტის ყველა ფერის ზომების გაერთიანება.
 */
function sizeSlots(product: ShopPageProduct, color: ShopPageColor) {
    const own = new Map(color.sizes.filter(item => item.size).map(item => [sizeKey(item.size!), item]));
    const all = product.colors.flatMap(item => item.sizes).flatMap(item => item.size ? [item.size] : []);
    let labels: string[];
    if (all.length && all.every(size => LETTER_SIZES.includes(sizeKey(size)))) {
        const indexes = all.map(size => LETTER_SIZES.indexOf(sizeKey(size)));
        labels = LETTER_SIZES.slice(Math.min(2, ...indexes), Math.max(5, ...indexes) + 1);
    } else {
        labels = [...new Map(all.map(size => [sizeKey(size), size])).values()];
    }
    return labels.map(label => ({ label: own.get(sizeKey(label))?.size ?? label, variant: own.get(sizeKey(label)) ?? null }));
}

/**
 * პროდუქტის გვერდი — ტელეფონზეც და დიდ ეკრანზეც ერთი და იგივე ღილაკები და ლოგიკა (დიდ ეკრანზე უბრალოდ ორ სვეტადაა):
 * ფოტო ლაიმისფერი წერტილებით (დიდ ეკრანზე ლაიმისფერი ისრებიც), სახელის გვერდით გული, ფერები, ზომა + რაოდენობა,
 * ფასის ზოლი („სულ ფასი“ = ფასი × რაოდენობა, კალათის ხატულა, ლაიმისფერი „ყიდვა“), ქვემოთ აღწერა და დეტალები.
 * ტელეფონზე: ფოტოზე მარცხნივ ზემოთ ლაიმისფერი „უკან“, მაღაზიის ზოლი სახელის ქვემოთაა, ფასის ზოლი კი sticky-ა —
 * ეკრანის ბოლოს მიჰყვება და აღწერის შემდეგ თავის ადგილზე ჩერდება. დიდ ეკრანზე მაღაზია აღწერის ბლოკშია.
 * ამოწურული ფერი გაფერმკრთალებულია, ამოწურული / არარსებული ზომა — წყვეტილი ჩარჩო და დიაგონალური ხაზი. ბევრი ფერი / ზომა ერთ ხაზზე რჩება და ჰორიზონტალურად სქროლავს.
 */
export default function ShopProductView({ product, categoryLabel }: { product: ShopPageProduct; categoryLabel: string | null }) {
    const router = useRouter();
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
    const { isFavorite, toggleFavorite, cart, setCartQuantity, notify } = useShopBag();
    const { requireLogin } = useShopAuth();
    // ეს ფერი + ზომა უკვე კალათაშია? მაშინ რაოდენობის მრიცხველი კალათის რაოდენობას აჩვენებს და ცვლის.
    const cartQuantity = cart[variant.id] ?? 0;
    const inCart = cartQuantity > 0;
    const shownQuantity = inCart ? cartQuantity : quantity;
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

    // უკან: საიდანაც მოვიდა (ქარდი, მაღაზია, ძებნა); თუ გვერდი პირდაპირ ბმულით გაიხსნა — მაღაზიის მთავარზე.
    function goBack() {
        if (window.history.length > 1) router.back();
        else router.push("/shop");
    }

    // კალათა და შენახვა: ეკრანი მაშინვე იცვლება (ShopBag); შეუსვლელს შესვლის ფანჯარა ეხსნება.
    // კალათის ღილაკი ჩართვა / გამორთვაა, როგორც ქარდზე: პირველი დაჭერა ამატებს არჩეულ რაოდენობას (არა +1 ყოველ ჯერზე),
    // მეორე — ამ ფერს + ზომას მთლიანად ამოშლის კალათიდან.
    const toggleCart = () => {
        if (inCart) void setCartQuantity(variant.id, 0).then(saved => { if (saved) notify("კალათიდან ამოიშალა"); });
        else void setCartQuantity(variant.id, quantity).then(saved => { if (saved) notify("კალათაში დაემატა"); });
    };
    const changeQuantity = (next: number) => {
        const value = Math.max(1, Math.min(Math.floor(stock), next));
        if (inCart) void setCartQuantity(variant.id, value);
        else setQuantity(value);
    };
    // პირდაპირი ყიდვა: მხოლოდ ეს ფერი + ზომა არჩეული რაოდენობით, კალათას არ ეხება. შეუსვლელს ჯერ შესვლის ფანჯარა ეხსნება.
    const buyNow = () => {
        if (stock <= 0 || !requireLogin("buy")) return;
        router.push(`/shop/buy?v=${encodeURIComponent(variant.id)}&q=${Math.max(1, Math.min(Math.floor(stock), shownQuantity))}`);
    };

    // „მარაგშია“ არ იწერება (ამოწურული პროდუქტი მაღაზიაში საერთოდ არ ჩანს); მხოლოდ გაფრთხილება, როცა ცოტა დარჩა ან ეს ვარიანტი ამოიწურა.
    const stockText = stock <= 0 ? (showSizes ? "ეს ზომა ამ ფერში ამოიწურა" : "ეს ფერი ამოიწურა")
        : stock <= 2 ? `დარჩა მხოლოდ ${stock} ${unit}` : null;
    const stockClass = stock <= 0 ? "text-danger" : "text-warning";

    const shopRow = (extra: string) => <div className={`${extra} items-center gap-3`}>
        <a href={shopHref} className="flex min-w-0 flex-1 items-center gap-3">
            <ShopLogo url={product.businessLogoUrl} />
            <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{product.businessName}</span>
                <span className="block text-xs text-text-secondary">მაღაზია</span>
            </span>
        </a>
        <a href={shopHref} className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#0f1c2e] px-4 text-sm font-semibold text-white transition hover:bg-[#16263c] dark:bg-white/10">
            <Icon icon="solar:shop-2-linear" className="h-4 w-4 text-[var(--shop-logo)]" aria-hidden="true" />
            ყველა პროდუქტი
        </a>
    </div>;

    // ფასის ზოლი: ფასი × რაოდენობა, კალათა (ნავი, მხოლოდ ხატულა) და პირდაპირი ყიდვა (ლაიმი).
    const buyBar = <div className="flex items-center gap-2 rounded-[1.75rem] border border-border bg-surface/95 p-2 pl-5 shadow-[0_-4px_30px_rgba(15,28,46,0.15)] backdrop-blur lg:shadow-[0_12px_32px_-14px_rgba(15,28,46,0.22)]">
        <div className="min-w-0 flex-1">
            <p className="text-xs text-text-secondary">სულ ფასი</p>
            <AnimatedPrice value={Number(variant.price) * shownQuantity} className="block truncate text-xl font-bold text-[var(--shop-price,var(--color-text-primary))]" />
        </div>
        <button type="button" disabled={stock <= 0 && !inCart} onClick={toggleCart} aria-pressed={inCart}
            aria-label={inCart ? "კალათიდან ამოშლა" : "კალათაში დამატება"} title={inCart ? "კალათიდან ამოშლა" : "კალათაში დამატება"}
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0f1c2e] transition hover:bg-[#16263c] active:scale-95 disabled:opacity-40 dark:bg-white/10 ${inCart ? "text-[var(--shop-logo)] ring-2 ring-[var(--shop-logo)] ring-offset-2 ring-offset-[var(--color-surface)]" : "text-white"}`}>
            <Icon key={inCart ? "in" : "out"} icon={inCart ? "solar:cart-check-bold" : "solar:cart-plus-linear"} className={`h-6 w-6 ${inCart ? "shop-heart-pop" : ""}`} aria-hidden="true" />
        </button>
        <button type="button" disabled={stock <= 0} onClick={buyNow}
            className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--shop-logo)] px-6 text-base font-bold text-[var(--shop-on-primary)] transition hover:brightness-95 active:scale-95 disabled:opacity-40">
            <Icon icon="solar:bag-check-linear" className="h-5 w-5" aria-hidden="true" />
            {stock <= 0 ? "ამოიწურა" : "ყიდვა"}
        </button>
    </div>;

    return <div>
        <div className="mt-1 grid gap-5 lg:mt-4 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-10">
            {/* დიდ ეკრანზე ფოტო კვადრატია ეკრანის სიმაღლით (მაქს. 36rem), რომ ფოტო + არჩევანი ერთ ეკრანზე ჩანდეს. */}
            <section aria-label="ფოტოები" className="min-w-0 space-y-3">
                <div className="relative aspect-square w-full overflow-hidden rounded-3xl bg-white lg:h-[max(22rem,min(calc(100vh-13rem),36rem))] lg:w-auto"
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
                            {/* სრული ფოტო: მინიატურა დიდ ზომაზე ბუნდოვანია. პირველი მაშინვე, დანარჩენი — საჭიროებისას. */}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={url} alt={`${product.name} — ${color.name}, ფოტო ${index + 1}`} draggable={false} decoding="async"
                                loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : "low"} className="absolute inset-0 h-full w-full select-none object-cover" />
                        </div>)}
                    </div>
                    {color.photos.length === 0 && <span className="absolute inset-0 flex items-center justify-center bg-background text-text-secondary">
                        <Icon icon="solar:gallery-linear" className="h-14 w-14 opacity-40" aria-hidden="true" />
                    </span>}

                    {/* ტელეფონზე: უკან დაბრუნება, ფოტოს მარცხენა ზედა კუთხეში. */}
                    <button type="button" onClick={goBack} aria-label="უკან" title="უკან" className={`${limeRound} absolute left-3 top-3 z-10 lg:hidden`}>
                        <Icon icon="solar:alt-arrow-left-linear" className="h-6 w-6" aria-hidden="true" />
                    </button>

                    {color.photos.length > 1 && <>
                        <button type="button" onClick={() => showPhoto(photoIndex - 1)} aria-label="წინა ფოტო" className={arrow("left-3")}>
                            <Icon icon="solar:alt-arrow-left-linear" className="h-6 w-6" aria-hidden="true" />
                        </button>
                        <button type="button" onClick={() => showPhoto(photoIndex + 1)} aria-label="შემდეგი ფოტო" className={arrow("right-3")}>
                            <Icon icon="solar:alt-arrow-right-linear" className="h-6 w-6" aria-hidden="true" />
                        </button>
                    </>}
                </div>
                {/* წერტილები ფოტოს ქვეშ: აქტიური — გრძელი და ლაიმისფერი. */}
                {color.photos.length > 1 && <div className="flex justify-center gap-1">
                    {color.photos.map((url, index) => <button key={url} type="button" onClick={() => setPhotoIndex(index)}
                        aria-label={`ფოტო ${index + 1}`} aria-current={index === photoIndex}
                        className="group/dot flex h-6 items-center px-0.5">
                        <span className={`block h-2 rounded-full transition-all duration-300 ${index === photoIndex ? "w-7 bg-[var(--shop-logo)] ring-1 ring-[#0f1c2e]/10" : "w-2 bg-text-secondary/30 group-hover/dot:bg-text-secondary/50"}`} />
                    </button>)}
                </div>}
            </section>

            <section aria-label="პროდუქტი" className="flex min-w-0 flex-col gap-5 lg:gap-6">
                {/* გული ყოველთვის ზემოთაა: სახელის პირველი ხაზი გულის შუაზეა (pt), გრძელი სახელი ქვემოთ გრძელდება, გული არ ინძრევა. */}
                <div className="flex items-start gap-3">
                    <h1 className="min-w-0 flex-1 break-words pt-[9px] text-2xl font-bold leading-tight sm:pt-[5px] sm:text-3xl">{product.name}</h1>
                    <button type="button" onClick={() => toggleFavorite(product.id)} aria-pressed={favorite}
                        aria-label={favorite ? "შენახულიდან ამოღება" : "შენახვა"} title={favorite ? "შენახულიდან ამოღება" : "შენახვა"}
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border shadow-sm transition active:scale-90 ${favorite ? "border-[#0f1c2e] bg-[#0f1c2e] text-[var(--shop-logo)] dark:border-[var(--shop-logo)]" : "border-border bg-surface hover:border-primary hover:text-accent"}`}>
                        <Icon key={favorite ? "on" : "off"} icon={favorite ? "solar:heart-bold" : "solar:heart-linear"} className={`h-6 w-6 ${favorite ? "shop-heart-pop" : ""}`} aria-hidden="true" />
                    </button>
                </div>

                {/* ფასდაკლება: ლაიმისფერი ბლოკი სახელის ქვეშ, არჩეულ ფერს / ზომას მიჰყვება. მარჯვნივ — დანაზოგი ერთ ცალზე. */}
                {variant.oldPrice && <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--shop-logo)] px-4 py-3 text-[var(--shop-on-primary)]">
                    <div className="min-w-0">
                        <p className="text-xs font-semibold opacity-80">ფასდაკლება {Math.round((1 - Number(variant.price) / Number(variant.oldPrice)) * 100)}%</p>
                        <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
                            <AnimatedPrice value={Number(variant.price)} className="text-2xl font-bold" />
                            <s className="text-sm opacity-70"><span className="sr-only">ძველი ფასი </span>{money(variant.oldPrice)}</s>
                        </p>
                    </div>
                    <p className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#0f1c2e] px-3 py-1.5 text-sm font-semibold text-[var(--shop-logo)]">
                        <Icon icon="solar:wallet-money-linear" className="h-4 w-4" aria-hidden="true" />
                        <span className="sr-only">დანაზოგი </span>-{money((Number(variant.oldPrice) - Number(variant.price)).toFixed(2))}
                    </p>
                </div>}

                <div role="group" aria-labelledby="shop-color-label">
                    <p id="shop-color-label" className="text-sm font-semibold">ფერი: <span className="font-normal text-text-secondary">{color.name}</span></p>
                    <div className="shop-row-scroll -mx-1 mt-2 flex gap-2.5 overflow-x-auto p-1">
                        {product.colors.map(item => {
                            const available = colorHasStock(item);
                            return <button key={item.id} type="button" onClick={() => pickColor(item)} aria-pressed={item.id === color.id}
                                aria-label={available ? item.name : `${item.name} (მარაგში არ არის)`} title={available ? item.name : `${item.name} — მარაგში არ არის`}
                                className={`h-11 w-11 shrink-0 rounded-full border-2 bg-surface p-[3px] transition ${item.id === color.id ? "border-primary" : "border-border hover:border-accent"} ${available ? "" : "opacity-35"}`}>
                                <span className="block h-full w-full rounded-full border border-black/10" style={{ backgroundColor: item.hex }} />
                            </button>;
                        })}
                    </div>
                </div>

                {/* ზომა და რაოდენობა (სათაურების გარეშე, ჰორიზონტალურად გასწორებული): თუ ორივე ეტევა — ერთ ხაზზე;
                    თუ ზომები ბევრია, რაოდენობა ქვედა ხაზზე ჩადის, ზომები კი თავის ხაზზე რჩება და ჰორიზონტალურად სქროლავს
                    (ზომის ბლოკის საწყისი სიგანე = მისი სრული სიგანე). */}
                <div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                    <div className="min-w-0 max-w-full flex-auto">
                        {showSizes && <div role="group" aria-label="ზომა" className="shop-row-scroll -mx-1 flex gap-2 overflow-x-auto p-1">
                                {sizeSlots(product, color).map(({ label, variant: item }) => {
                                    const available = !!item && inStock(item.stock);
                                    const selected = item?.id === variant.id;
                                    return <button key={label} type="button" disabled={!available} aria-pressed={selected}
                                        aria-label={available ? label : `${label} (მარაგში არ არის)`} title={available ? undefined : "მარაგში არ არის"}
                                        onClick={() => { if (item) { setSizeId(item.id); setQuantity(1); } }}
                                        className={`relative h-11 min-w-11 shrink-0 overflow-hidden whitespace-nowrap rounded-xl border px-3 text-sm font-semibold transition ${selected ? "border-primary bg-primary text-[var(--shop-on-primary,#fff)]"
                                            : available ? "border-border bg-surface hover:border-accent" : "cursor-not-allowed border-dashed border-text-secondary/40 bg-background text-text-secondary/60"}`}>
                                        {label}
                                        {/* არარსებული / ამოწურული ზომა: წყვეტილი ჩარჩო + ყუთზე გადასმული დიაგონალური ხაზი. */}
                                        {!available && <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full text-text-secondary/45" viewBox="0 0 10 10" preserveAspectRatio="none">
                                            <line x1="0" y1="10" x2="10" y2="0" stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                                        </svg>}
                                    </button>;
                                })}
                        </div>}
                    </div>
                    <div className="ml-auto shrink-0">
                        <div role="group" aria-label="რაოდენობა" className="flex items-center rounded-xl border border-border bg-surface">
                            <button type="button" aria-label="რაოდენობის შემცირება" disabled={shownQuantity <= 1} onClick={() => changeQuantity(shownQuantity - 1)}
                                className="flex h-11 w-10 items-center justify-center text-xl disabled:opacity-30">−</button>
                            <span aria-live="polite" className="min-w-7 text-center font-semibold">{shownQuantity}</span>
                            <button type="button" aria-label="რაოდენობის გაზრდა" disabled={shownQuantity >= stock} onClick={() => changeQuantity(shownQuantity + 1)}
                                className="flex h-11 w-10 items-center justify-center text-xl disabled:opacity-30">+</button>
                        </div>
                    </div>
                </div>
                {stockText && <p role="status" className={`mt-2 text-sm ${stockClass}`}>{stockText}</p>}
                </div>

                {/* მაღაზია ზომების ქვეშ (ტელეფონზეც და დიდ ეკრანზეც); დიდ ეკრანზე ფასის ზოლის ზემოთაა, თხელი ხაზით გამოყოფილი. */}
                {shopRow("flex lg:border-t lg:border-border lg:pt-5")}

                {/* დიდ ეკრანზე ფასის ზოლი არჩევანის ქვემოთაა (ტელეფონზე — აღწერის შემდეგ, sticky). */}
                <div className="hidden lg:block">{buyBar}</div>
            </section>
        </div>

        <div className="mt-8 grid gap-6 lg:mt-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
            <section aria-labelledby="shop-description" className="min-w-0 lg:rounded-2xl lg:border lg:border-border lg:bg-surface lg:p-6">
                <h2 id="shop-description" className="mb-3 text-lg font-semibold">აღწერა</h2>
                <ShopDescription text={product.description} />
            </section>
            <section aria-labelledby="shop-details" className="min-w-0 lg:rounded-2xl lg:border lg:border-border lg:bg-surface lg:p-6">
                <h2 id="shop-details" className="mb-3 text-lg font-semibold">დეტალები</h2>
                {/* მხოლოდ არჩეული ფერი და ზომა; ბრენდის გარეშე პროდუქტს ბრენდის ხაზი არ აქვს. */}
                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                    {product.brand && <><dt className="text-text-secondary">ბრენდი</dt><dd className="break-words">{product.brand}</dd></>}
                    {categoryLabel && <><dt className="text-text-secondary">კატეგორია</dt><dd>{categoryLabel}</dd></>}
                    <dt className="text-text-secondary">ფერი</dt><dd className="break-words">{color.name}</dd>
                    {showSizes && variant.size && <><dt className="text-text-secondary">ზომა</dt><dd className="break-words">{variant.size}</dd></>}
                </dl>
            </section>
        </div>

        {/* ტელეფონის ფასის ზოლი: აღწერამდე ეკრანის ბოლოს ეკვრის, აღწერის შემდეგ თავის ადგილზე რჩება. */}
        <div className="shop-buy-bar sticky bottom-0 z-[5] -mx-1 mt-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
            <div className="mx-auto max-w-xl">{buyBar}</div>
        </div>
    </div>;
}

function ShopLogo({ url }: { url: string | null }) {
    return <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain" />
            : <Icon icon="solar:shop-2-linear" className="h-5 w-5 text-text-secondary" aria-hidden="true" />}
    </span>;
}
