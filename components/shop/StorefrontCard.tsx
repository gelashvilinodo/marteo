"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Icon } from "@iconify/react";
import type { StorefrontCard as Card } from "@/lib/marteoshop/storefront";
import { useShopBag } from "@/components/shop/ShopBag";
import { useShopAuth } from "@/components/shop/ShopAuth";
import ShopVariantPicker from "@/components/shop/ShopVariantPicker";
import CardPhotoStrip from "@/components/shop/CardPhotoStrip";

import { money } from "@/lib/marteoshop/money";

export { money };

const roundButton = "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition active:scale-90 motion-reduce:transition-none sm:h-11 sm:w-11";

/**
 * პროდუქტის ქარდი: მომრგვალებული ჩარჩო, შიგნით მომრგვალებული ფოტო (ტელეფონზე ფოტო ჩარჩოს ეკვრის, ბადე ეკრანის კიდემდეა). მთელი ქარდი პროდუქტის გვერდის ბმულია; მაღაზიის სახელი ქარდზე არ წერია. ფოტოზე მარჯვნივ ზემოთ — გული (შენახვა),
 * ქვემოთ — ფერები. ქვემოთ ფასი და ორი ღილაკი:
 * - კალათა: ჩართვა / გამორთვა (დამატება ერთი ცალით ან ამოშლა). რაოდენობა მხოლოდ კალათის გვერდზე იცვლება.
 * - ყიდვა: კალათას არ ეხება — ერთი პროდუქტის (1 ცალი) ყიდვის გვერდი /shop/buy.
 * ყველა ქარდი ერთი ზომისაა: ფოტო ყოველთვის კვადრატია, სახელს და აღწერას თითო-ორი ხაზი აქვს.
 */
export default function StorefrontCard({ product }: { product: Card }) {
    const router = useRouter();
    const { isFavorite, toggleFavorite, cart, setCartQuantity } = useShopBag();
    const { requireLogin } = useShopAuth();
    const [picker, setPicker] = useState<"cart" | "buy" | null>(null);
    const favorite = isFavorite(product.id);
    // კალათაშია, თუ ამ პროდუქტის რომელიმე ფერი / ზომა კალათაშია.
    const inCart = product.variants.filter(variant => (cart[variant.id] ?? 0) > 0);
    const href = `/shop/p/${product.id}`;
    const price = money(product.minPrice);
    // „-დან“ ტელეფონზე პატარა ასოებით, რომ ფასი და ორი ღილაკი ერთ ხაზზე დაეტიოს; დესკტოპზე ისეთივეა, როგორც ფასი.
    const from = product.minPrice !== product.maxPrice && <span className="max-sm:text-[10px] max-sm:font-semibold">-დან</span>;
    // ფასდაკლება (მარაგის მქონე რომელიმე ვარიანტზე): ფოტოზე ნავი ნიშანი, ქარდს ლაიმისფერი ჩარჩო, ფასი ლაიმისფერ აბრაში.
    const discount = product.discount;

    function act(kind: "cart" | "buy", variantId: string) {
        // კალათაში ერთი ცალი ემატება; ღილაკი და ჰედერის ციფრი მაშინვე იცვლება.
        if (kind === "cart") void setCartQuantity(variantId, 1);
        // ყიდვა: მხოლოდ ეს ვარიანტი, 1 ცალი, კალათის ავლით. შეუსვლელს ჯერ შესვლის ფანჯარა ეხსნება.
        else if (requireLogin("buy")) router.push(`/shop/buy?v=${encodeURIComponent(variantId)}&q=1`);
    }

    function start(kind: "cart" | "buy") {
        // კალათაში უკვე არის — ღილაკი ამოშლის.
        if (kind === "cart" && inCart.length) {
            for (const variant of inCart) void setCartQuantity(variant.id, 0);
            return;
        }
        // ყიდვა შესვლის გარეშე არ შეიძლება — ფერის / ზომის არჩევამდე ვამოწმებთ.
        if (kind === "buy" && !requireLogin("buy")) return;
        // ერთი ვარიანტი — პირდაპირ; რამდენიმე (ფერი / ზომა) — ჯერ არჩევა.
        if (product.variants.length === 1) act(kind, product.variants[0].id);
        else if (product.variants.length > 1) setPicker(kind);
    }

    return <article className={`group relative flex h-full min-w-0 flex-col rounded-[20px] bg-surface p-0 shadow-[0_12px_32px_-14px_rgba(15,28,46,0.22)] transition duration-300 sm:rounded-[30px] sm:p-2.5 sm:hover:-translate-y-0.5 sm:hover:shadow-[0_18px_40px_-14px_rgba(15,28,46,0.32)] motion-reduce:transition-none ${discount
            ? "border-2 border-[var(--shop-logo)] sm:border-0 sm:ring-2 sm:ring-[var(--shop-logo)]"
            : "border border-black/[0.06] dark:border-white/[0.08] sm:border-0 sm:ring-1 sm:ring-black/[0.04] sm:dark:ring-white/[0.06]"}`}>
        {/* ტელეფონზე ფოტო ქარდის ჩარჩოს პირდაპირ ეკვრის (შიდა დაშორება არ აქვს); დესკტოპზე — ჩარჩოს შიგნით, მომრგვალებული. */}
        <div className={`relative aspect-square w-full shrink-0 overflow-hidden bg-white sm:rounded-[24px] ${discount ? "rounded-t-[18px]" : "rounded-t-[19px]"}`}>
            {/* ფოტოები: ტელეფონზე თითით გადაიფურცლება; ეტაპობრივად იტვირთება (CardPhotoStrip). */}
            <CardPhotoStrip photos={product.photos} href={href} />

            {/* გული (შენახვა): მაშინვე ლაიმისფერი ხდება; ბაზამ თუ ვერ შეინახა, ისევ თეთრდება (ShopBag). */}
            <button type="button" onClick={() => toggleFavorite(product.id)} aria-pressed={favorite}
                aria-label={favorite ? "შენახულიდან ამოღება" : "შენახვა"} title={favorite ? "შენახულიდან ამოღება" : "შენახვა"}
                className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-[#0f1c2e]/45 text-white backdrop-blur-md transition hover:bg-[#0f1c2e]/65 active:scale-90 motion-reduce:transition-none sm:right-3 sm:top-3 sm:h-10 sm:w-10">
                <Icon key={favorite ? "on" : "off"} icon={favorite ? "solar:heart-bold" : "solar:heart-linear"}
                    className={`h-[18px] w-[18px] sm:h-[22px] sm:w-[22px] ${favorite ? "shop-heart-pop text-[var(--shop-logo)]" : ""}`} aria-hidden="true" />
            </button>

            {discount && <p className="pointer-events-none absolute left-0 top-3 z-[3] flex items-center gap-1 rounded-r-full bg-[#0f1c2e] py-1 pl-2.5 pr-3 text-xs font-bold text-[var(--shop-logo)] sm:top-4 sm:text-sm">
                <Icon icon="solar:tag-price-bold" className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="sr-only">ფასდაკლება </span>-{discount.percent}%{discount.upTo ? "-მდე" : ""}
            </p>}

            {product.colors.length > 1 && <ul aria-label="ფერები"
                className="pointer-events-none absolute bottom-2.5 left-1/2 z-[3] flex max-w-[85%] -translate-x-1/2 gap-1.5 overflow-hidden rounded-full bg-[#0f1c2e]/40 px-2 py-1.5 backdrop-blur-md">
                {product.colors.map(color => <li key={color.name} className="shrink-0">
                    <span title={color.inStock ? color.name : `${color.name} — მარაგში არ არის`}
                        className={`block h-2.5 w-2.5 rounded-full ring-1 ring-white/70 ${color.inStock ? "" : "opacity-35"}`}
                        style={{ backgroundColor: color.hex }} />
                    <span className="sr-only">{color.inStock ? color.name : `${color.name} (მარაგში არ არის)`}</span>
                </li>)}
            </ul>}
        </div>

        <div className="flex flex-1 flex-col px-2.5 pb-2.5 pt-2 sm:px-2.5 sm:pb-1 sm:pt-4">
            <h3 className="line-clamp-2 break-words text-base font-bold leading-snug text-text-primary sm:text-lg">
                {/* ბმული მთელ ქარდს ფარავს (after:inset-0): ქარდზე სადაც არ უნდა დააჭირო, პროდუქტზე გადადის.
                    გული, კალათა და ყიდვა მის ზემოთაა (z-10) და ისევ თავის საქმეს აკეთებს. */}
                <Link href={href} className="outline-none after:absolute after:inset-0 after:z-[1] after:rounded-[18px] after:content-[''] focus-visible:underline focus-visible:after:ring-2 focus-visible:after:ring-[var(--shop-logo)] sm:after:rounded-[30px]">{product.name}</Link>
            </h3>
            {product.summary && <p className="mt-1.5 hidden break-words sm:line-clamp-2 text-xs leading-relaxed text-text-secondary/80 sm:text-sm">{product.summary}</p>}

            <div className="mt-auto flex flex-wrap items-center justify-between gap-1.5 pt-2.5 sm:gap-2 sm:pt-4">
                {discount
                    /* ტელეფონზე ძველი ფასი ახლის ზემოთაა (ორ ხაზად), რომ აბრა ვიწრო იყოს და ღილაკებთან ერთ ხაზზე დაეტიოს. */
                    ? <p className="flex min-h-8 flex-col items-start justify-center gap-0.5 whitespace-nowrap rounded-xl bg-[var(--shop-logo)] px-2 py-1 leading-none text-[var(--shop-on-primary)] sm:h-11 sm:flex-row sm:items-center sm:gap-1.5 sm:rounded-full sm:px-4 sm:py-0">
                        {discount.oldPrice && <s className="text-[10px] font-semibold leading-none opacity-60 sm:text-sm"><span className="sr-only">ძველი ფასი </span>{money(discount.oldPrice)}</s>}
                        <span className="text-[15px] font-extrabold leading-none sm:text-xl">{price}{from}</span>
                    </p>
                    : <p className="flex h-8 items-center whitespace-nowrap rounded-full text-[15px] font-bold text-[var(--shop-price,var(--color-text-primary))] sm:h-11 sm:bg-black/[0.06] sm:px-4 sm:text-lg sm:dark:bg-white/10">{price}{from}</p>}
                <div className="relative z-10 ml-auto flex gap-1 sm:gap-2">
                    <button type="button" onClick={() => start("cart")} aria-pressed={inCart.length > 0}
                        aria-label={inCart.length ? "კალათიდან ამოშლა" : "კალათაში დამატება"} title={inCart.length ? "კალათიდან ამოშლა" : "კალათაში დამატება"}
                        className={`${roundButton} bg-[#0f1c2e] hover:bg-[#16263c] dark:bg-white/10 dark:hover:bg-white/15 ${inCart.length ? "text-[var(--shop-logo)] border-2 border-[var(--shop-logo)] bg-clip-content p-0.5 sm:p-[3px]" : "text-white"}`}>
                        <Icon key={inCart.length ? "in" : "out"} icon={inCart.length ? "solar:cart-check-bold" : "solar:cart-plus-linear"}
                            className={`h-[18px] w-[18px] sm:h-5 sm:w-5 ${inCart.length ? "shop-heart-pop" : ""}`} aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => start("buy")} aria-label="ყიდვა" title="ყიდვა"
                        className={`${roundButton} bg-[var(--shop-logo)] text-[var(--shop-on-primary)] hover:brightness-95`}>
                        <Icon icon="solar:bag-check-linear" className="h-[18px] w-[18px] sm:h-5 sm:w-5" aria-hidden="true" />
                    </button>
                </div>
            </div>
        </div>

        {picker && <ShopVariantPicker product={product} mode={picker} onClose={() => setPicker(null)}
            onPick={variantId => { setPicker(null); void act(picker, variantId); }} />}
    </article>;
}
