"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import type { StorefrontCard as Card } from "@/lib/marteoshop/storefront";
import { useShopBag } from "@/components/shop/ShopBag";
import { money } from "@/components/shop/StorefrontCard";
import ShopVariantPicker from "@/components/shop/ShopVariantPicker";

/** მარჯვნივ: ქარდი სიგანის ამ ნაწილზე ჩერდება და კალათის დამატებას აჩვენებს. */
const CART_STOP = 0.3;
/** გაშვებისას ამაზე მეტად გაწეული (ან სწრაფად გასრიალებული) ქარდი მოქმედებს. */
const CART_TRIGGER = 0.2;
const DELETE_TRIGGER = 0.35;
const FLICK_SPEED = 0.5; // px/ms

const SLIDE_MS = 220;
const COLLAPSE_MS = 260;
const HOLD_MS = 850;

type Phase = "idle" | "drag" | "back" | "cart" | "added" | "out" | "gone";

/**
 * შენახულების გვერდი ტელეფონზე: ჰორიზონტალური ქარდი (მარცხნივ ფოტო, მარჯვნივ ინფორმაცია).
 * - მარცხნივ გასრიალება → წითელი „წაშლა“; გაშვებისას ქარდი ბოლომდე გადის, სიმაღლე იკეცება და ქვემოთა ქარდები ადის.
 * - მარჯვნივ გასრიალება → ლაიმისფერი „კალათაში“; ქარდი ~30%-ზე ჩერდება, კალათის აიქონი „შესრულებულად“ იქცევა,
 *   ~1 წამი დგას და თავის ადგილას ბრუნდება. რამდენიმე ფერი / ზომა — ჯერ არჩევის ფანჯარა.
 * უკვე კალათაში მყოფ პროდუქტზე მარჯვნივ გასრიალება კალათიდან იღებს (მუქი ფონი, „ამოღება“), იგივე 30%-იანი გაჩერებით.
 * დესკტოპზე ჩვეულებრივი StorefrontCard რჩება.
 */
export default function SavedSwipeRow({ product, onGone }: { product: Card; onGone: (productId: string) => void }) {
    const { cart, isFavorite, toggleFavorite, setCartQuantity, notify } = useShopBag();
    const [phase, setPhase] = useState<Phase>("idle");
    const [offset, setOffset] = useState(0);
    const [picker, setPicker] = useState(false);
    const [rowWidth, setRowWidth] = useState(360);
    const picked = useRef(false);
    /** ეს გასრიალება კალათიდან იღებს (პროდუქტი უკვე კალათაშია). ჟესტის დასაწყისში ვიმახსოვრებთ, რადგან inCart შუაში იცვლება. */
    const [takeOut, setTakeOut] = useState(false);
    const rowRef = useRef<HTMLDivElement>(null);
    const gesture = useRef<{ id: number; x: number; y: number; t: number; lastX: number; lastT: number; axis: "x" | "y" | null } | null>(null);
    const timers = useRef<number[]>([]);

    const inCart = product.variants.some(variant => (cart[variant.id] ?? 0) > 0);
    const favorite = isFavorite(product.id);
    const price = product.minPrice === product.maxPrice ? money(product.minPrice) : `${money(product.minPrice)}-დან`;
    const href = `/shop/p/${product.id}`;

    const later = (ms: number, run: () => void) => { timers.current.push(window.setTimeout(run, ms)); };
    useEffect(() => () => timers.current.forEach(window.clearTimeout), []);

    // ბაზამ წაშლა ვერ შეინახა (ShopBag გულს აბრუნებს) — ქარდიც ბრუნდება.
    useEffect(() => {
        if (favorite && (phase === "out" || phase === "gone")) {
            timers.current.forEach(window.clearTimeout);
            // eslint-disable-next-line react-hooks/set-state-in-effect -- ShopBag-ის უკან დაბრუნებასთან სინქრონი
            setPhase("back");
            setOffset(0);
        }
    }, [favorite, phase]);

    const width = () => {
        const value = rowRef.current?.offsetWidth ?? 360;
        setRowWidth(value);
        return value;
    };

    function springBack() {
        setPhase("back");
        setOffset(0);
        later(SLIDE_MS, () => setPhase("idle"));
    }

    function remove() {
        setPhase("out");
        setOffset(-width() * 1.1);
        toggleFavorite(product.id); // ჰედერის გულის ციფრი მაშინვე იკლებს
        later(SLIDE_MS, () => setPhase("gone"));
        later(SLIDE_MS + COLLAPSE_MS, () => onGone(product.id));
    }

    function showAdded() {
        setPhase("added");
        navigator.vibrate?.(12);
        later(HOLD_MS, springBack);
    }

    function addToCart() {
        setTakeOut(inCart);
        setPhase("cart");
        setOffset(width() * CART_STOP);
        // უკვე კალათაშია — ამოვიღოთ (ყველა ფერი / ზომა, როგორც დესკტოპის ქარდზე).
        if (inCart) {
            for (const variant of product.variants) if ((cart[variant.id] ?? 0) > 0) void setCartQuantity(variant.id, 0);
            later(120, showAdded);
        // ერთი ვარიანტი: პირდაპირ; რამდენიმე: ჯერ არჩევა.
        } else if (product.variants.length === 1) {
            void setCartQuantity(product.variants[0].id, 1);
            later(120, showAdded);
        } else if (product.variants.length > 1) { picked.current = false; setPicker(true); }
        else { notify("პროდუქტი მარაგში აღარ არის", "error"); springBack(); }
    }

    function onPointerDown(event: ReactPointerEvent) {
        if (phase !== "idle" || (event.pointerType === "mouse" && event.button !== 0)) return;
        const now = event.timeStamp;
        setTakeOut(inCart);
        gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, t: now, lastX: event.clientX, lastT: now, axis: null };
        width();
    }

    function onPointerMove(event: ReactPointerEvent) {
        const g = gesture.current;
        if (!g || g.id !== event.pointerId) return;
        const dx = event.clientX - g.x;
        const dy = event.clientY - g.y;
        if (!g.axis) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
            g.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
            if (g.axis === "y") { gesture.current = null; return; } // ვერტიკალური სქროლი — ბრაუზერისაა
            (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
            setPhase("drag");
        }
        g.lastX = event.clientX;
        g.lastT = event.timeStamp;
        const stop = rowWidth * CART_STOP;
        // მარჯვნივ 30%-ის იქით ძლივს მიდის (რეზინი); მარცხნივ თავისუფლად.
        setOffset(dx > stop ? stop + (dx - stop) * 0.25 : dx);
    }

    function onPointerUp(event: ReactPointerEvent) {
        const g = gesture.current;
        gesture.current = null;
        if (!g || g.id !== event.pointerId || g.axis !== "x") return;
        blockNextClick();
        const dx = event.clientX - g.x;
        const speed = (event.clientX - g.lastX) / Math.max(1, event.timeStamp - g.lastT) || dx / Math.max(1, event.timeStamp - g.t);
        const w = width();
        if (dx < 0 && (dx < -w * DELETE_TRIGGER || (speed < -FLICK_SPEED && dx < -40))) remove();
        else if (dx > 0 && (dx > w * CART_TRIGGER || (speed > FLICK_SPEED && dx > 30))) addToCart();
        else springBack();
    }

    /** გასრიალების შემდეგ ბრაუზერი „დაწკაპუნებას“ გზავნის — ქარდი უკვე გაიწია და ის შეიძლება ბმულზე მოხვდეს. */
    function blockNextClick() {
        const block = (event: MouseEvent) => { event.preventDefault(); event.stopPropagation(); };
        window.addEventListener("click", block, { capture: true, once: true });
        window.setTimeout(() => window.removeEventListener("click", block, { capture: true }), 350);
    }

    function onPointerCancel() {
        if (gesture.current?.axis === "x") springBack();
        gesture.current = null;
    }

    const w = rowWidth;
    const left = offset > 0; // მარჯვნივ გაწეული — მარცხნივ ლაიმისფერი ფონი ჩანს
    const progress = Math.min(1, Math.abs(offset) / (w * (left ? CART_TRIGGER : DELETE_TRIGGER)));
    const armed = progress >= 1 || phase === "cart" || phase === "added" || phase === "out" || phase === "gone";
    const added = phase === "added";
    const moving = phase === "drag" ? "none" : `transform ${phase === "out" ? SLIDE_MS : phase === "cart" ? 180 : SLIDE_MS}ms cubic-bezier(0.2, 0.8, 0.3, 1)`;

    return <div className="grid motion-reduce:transition-none" aria-hidden={phase === "gone" || undefined}
        style={{ gridTemplateRows: phase === "gone" ? "0fr" : "1fr", opacity: phase === "gone" ? 0 : 1, transition: `grid-template-rows ${COLLAPSE_MS}ms ease, opacity ${COLLAPSE_MS}ms ease` }}>
        {/* overflow-y-clip: სიმაღლის დაკეცვისას მხოლოდ ვერტიკალურად ჭრის — ქარდი გვერდულად ეკრანის კიდემდე გადის (როგორც კალათაში);
            გვერდულ სქროლს ShopScrollArea-ს overflow-x-hidden არ აჩენს. */}
        <div className="min-h-0 overflow-y-clip">
            <div className="pb-3">
                <div ref={rowRef} className="relative isolate rounded-[20px]">
                    {/* ფონი გასრიალებისას: მარცხნივ კალათაში (ლაიმი) ან კალათიდან ამოღება (მუქი), მარჯვნივ წაშლა (წითელი). */}
                    {offset !== 0 && <div className="absolute inset-0 -z-10 overflow-hidden rounded-[20px]">{left
                        ? <div className={`flex h-full items-center pl-5 ${takeOut ? "bg-[#0f1c2e] text-[var(--shop-logo)]" : "bg-[var(--shop-logo)] text-[#0f1c2e]"}`}>
                            <span className="flex flex-col items-center gap-1" style={{ width: w * CART_STOP - 28, opacity: 0.35 + progress * 0.65 }}>
                                <Icon key={added ? "done" : "cart"} icon={added ? "solar:check-circle-bold" : takeOut ? (armed ? "solar:cart-cross-bold" : "solar:cart-cross-linear") : armed ? "solar:cart-plus-bold" : "solar:cart-plus-linear"}
                                    className={`h-7 w-7 transition-transform duration-150 ${added ? "shop-heart-pop" : ""}`}
                                    style={{ transform: added ? undefined : `scale(${0.75 + progress * 0.35})` }} aria-hidden="true" />
                                <span className="text-xs font-bold">{takeOut ? (added ? "ამოღებულია" : "ამოღება") : added ? "დაემატა" : "კალათაში"}</span>
                            </span>
                        </div>
                        : <div className="flex h-full items-center justify-end bg-delete pr-6 text-white">
                            <span className="flex flex-col items-center gap-1" style={{ opacity: 0.35 + progress * 0.65 }}>
                                <Icon icon={armed ? "solar:trash-bin-trash-bold" : "solar:trash-bin-trash-linear"} className="h-7 w-7 transition-transform duration-150"
                                    style={{ transform: `scale(${0.75 + progress * 0.35})${armed ? " rotate(-8deg)" : ""}` }} aria-hidden="true" />
                                <span className="text-xs font-bold">წაშლა</span>
                            </span>
                        </div>}</div>}

                    <article onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}
                        className={`relative flex touch-pan-y select-none gap-3 rounded-[20px] bg-surface p-1.5 shadow-[0_12px_32px_-14px_rgba(15,28,46,0.22)] ${product.discount ? "ring-2 ring-[var(--shop-logo)]" : "ring-1 ring-black/[0.04] dark:ring-white/[0.06]"}`}
                        style={{ transform: `translate3d(${offset}px,0,0)`, transition: moving }}>
                        <div className="relative aspect-square w-28 shrink-0 overflow-hidden rounded-[15px] bg-white">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {product.photoUrl ? <img src={product.photoUrl} alt="" loading="lazy" decoding="async" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
                                : <span className="absolute inset-0 flex items-center justify-center bg-background text-text-secondary"><Icon icon="solar:gallery-linear" className="h-8 w-8 opacity-40" /></span>}
                            {inCart && <span className="shop-badge-pop absolute bottom-1.5 left-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#0f1c2e] text-[var(--shop-logo)] ring-2 ring-[var(--shop-logo)]"
                                title="კალათაშია">
                                <Icon icon="solar:cart-check-bold" className="h-3.5 w-3.5" aria-hidden="true" />
                                <span className="sr-only">კალათაშია</span>
                            </span>}
                        </div>

                        <div className="flex min-w-0 flex-1 flex-col py-1 pr-2">
                            <h3 className="line-clamp-2 break-words text-[15px] font-bold leading-snug text-text-primary">
                                <Link href={href} draggable={false} className="outline-none after:absolute after:inset-0 after:rounded-[20px] after:content-[''] focus-visible:underline">{product.name}</Link>
                            </h3>
                            {product.summary && <p className="mt-0.5 line-clamp-1 break-words text-xs text-text-secondary/80">{product.summary}</p>}
                            <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                                <p className="whitespace-nowrap text-[15px] font-bold text-[var(--shop-price,var(--color-text-primary))]">{price}</p>
                                {product.colors.length > 1 && <ul aria-label="ფერები" className="flex min-w-0 gap-1 overflow-hidden p-0.5">
                                    {product.colors.map(color => <li key={color.name} className="shrink-0">
                                        <span title={color.name} className={`block h-3 w-3 rounded-full ring-1 ring-black/15 ${color.inStock ? "" : "opacity-35"}`} style={{ backgroundColor: color.hex }} />
                                        <span className="sr-only">{color.name}</span>
                                    </li>)}
                                </ul>}
                            </div>
                        </div>

                        {/* გასრიალება ეკრანის წამკითხველს და კლავიატურას ვერ მიუწვდება — მათთვის ღილაკები. */}
                        <span className="sr-only">
                            <button type="button" onClick={addToCart}>{inCart ? "კალათიდან ამოღება" : "კალათაში დამატება"}</button>
                            <button type="button" onClick={remove}>შენახულიდან ამოშლა</button>
                        </span>
                    </article>
                </div>
            </div>
        </div>

        {picker && <ShopVariantPicker product={product} mode="cart"
            onClose={() => { setPicker(false); if (!picked.current) springBack(); }}
            onPick={variantId => { picked.current = true; setPicker(false); void setCartQuantity(variantId, Math.max(1, cart[variantId] ?? 0)); showAdded(); }} />}
    </div>;
}
