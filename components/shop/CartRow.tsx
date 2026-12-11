"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import type { ShopCartLine } from "@/lib/marteoshop/bag";
import AnimatedPrice from "@/components/shop/AnimatedPrice";
import { money } from "@/lib/marteoshop/money";
import CartVariantDialog, { hasOtherVariants } from "@/components/shop/CartVariantDialog";

/** მარჯვნივ: ქარდი სიგანის ამ ნაწილზე ჩერდება და ფერის / ზომის მოქმედებას აჩვენებს. */
const EDIT_STOP = 0.3;
const EDIT_TRIGGER = 0.2;
const DELETE_TRIGGER = 0.35;
const FLICK_SPEED = 0.5; // px/ms

const SLIDE_MS = 240;
const COLLAPSE_MS = 280;
/** სხვა ფერი / ზომა რომ არ აქვს — ამდენ ხანს ჩანს შეტყობინება. */
const NONE_HOLD_MS = 1300;

type Phase = "idle" | "drag" | "back" | "edit" | "none" | "out" | "gone";

const stepButton = "flex h-10 w-10 items-center justify-center rounded-full text-lg font-semibold transition hover:bg-black/5 disabled:opacity-30 disabled:hover:bg-transparent dark:hover:bg-white/10";

/**
 * კალათის ერთი ქარდი (დესკტოპიც და ტელეფონიც).
 * - მთელი ქარდი პროდუქტის გვერდის ბმულია (სათაურის ::after); ღილაკები მის ზემოთაა და თავისას აკეთებს.
 * - წაშლა: ქარდი მარცხნივ გადის და ქრება, სიმაღლე იკეცება და ქვემოთა ქარდები ადის.
 *   დესკტოპზე წითელი ურნით, ტელეფონზე (md-ზე ნაკლები) მხოლოდ მარცხნივ გასრიალებით — ურნა იქ დამალულია.
 * - ფერი / ზომა: დესკტოპზე ერთ ხაზზე დაჭერით, ტელეფონზე მარჯვნივ გასრიალებით (ქარდი ~30%-ზე ჩერდება და ფანჯარა ქვემოდან ამოდის).
 *   სხვა ფერი / ზომა თუ არ აქვს, გასრიალებულ ადგილას ამას წერს და ქარდი ბრუნდება.
 */
export default function CartRow({ line, quantity, onRemove, onGone, onQuantity, onReplace }: {
    line: ShopCartLine; quantity: number;
    onRemove: () => void; onGone: () => void;
    onQuantity: (quantity: number) => void; onReplace: (variantId: string) => void;
}) {
    const [phase, setPhase] = useState<Phase>("idle");
    const [offset, setOffset] = useState(0);
    const [editing, setEditing] = useState(false);
    const [rowWidth, setRowWidth] = useState(360);
    const rowRef = useRef<HTMLDivElement>(null);
    const gesture = useRef<{ id: number; x: number; y: number; t: number; lastX: number; lastT: number; axis: "x" | "y" | null } | null>(null);
    const timers = useRef<number[]>([]);
    // წაშლის ანიმაციისას კალათაში უკვე 0-ია — ქარდზე ბოლო რაოდენობა რჩება.
    const [lastQuantity, setLastQuantity] = useState(quantity);
    if (quantity > 0 && quantity !== lastQuantity) setLastQuantity(quantity);

    const shownQuantity = quantity > 0 ? quantity : lastQuantity;
    const stock = Math.floor(Number(line.stock));
    const available = !line.hidden && stock > 0;
    const count = Math.min(shownQuantity, stock);
    const total = available ? Number(line.price) * count : 0;
    const editable = hasOtherVariants(line);
    const href = `/shop/p/${line.productId}`;
    const warning = line.hidden ? "ეს პროდუქტი აღარ იყიდება"
        : stock <= 0 ? "მარაგში აღარ არის"
        : shownQuantity > stock ? `მარაგშია მხოლოდ ${stock} ${line.unit ?? "ცალი"}` : "";

    const later = (ms: number, run: () => void) => { timers.current.push(window.setTimeout(run, ms)); };
    useEffect(() => () => timers.current.forEach(window.clearTimeout), []);

    // ბაზამ წაშლა ვერ შეინახა (ShopBag რაოდენობას აბრუნებს) — ქარდიც ბრუნდება.
    useEffect(() => {
        if (quantity > 0 && (phase === "out" || phase === "gone")) {
            timers.current.forEach(window.clearTimeout);
            // eslint-disable-next-line react-hooks/set-state-in-effect -- ShopBag-ის უკან დაბრუნებასთან სინქრონი
            setPhase("back");
            setOffset(0);
        }
    }, [quantity, phase]);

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
        if (phase === "out" || phase === "gone") return;
        setPhase("out");
        setOffset(-width() * 1.1);
        onRemove(); // ჰედერის კალათის ციფრი და ჯამი მაშინვე იცვლება
        later(SLIDE_MS, () => setPhase("gone"));
        later(SLIDE_MS + COLLAPSE_MS, onGone);
    }

    /** მარჯვნივ გასრიალება: ფანჯარა, ან — სხვა ვარიანტი თუ არ არის — მოკლე შეტყობინება. */
    function swipeEdit() {
        setOffset(width() * EDIT_STOP);
        navigator.vibrate?.(12);
        if (editable) { setPhase("edit"); setEditing(true); }
        else { setPhase("none"); later(NONE_HOLD_MS, springBack); }
    }

    function onPointerDown(event: ReactPointerEvent) {
        // გასრიალება მხოლოდ ტელეფონის სიგანეზე; დესკტოპზე ღილაკებია.
        if (phase !== "idle" || !window.matchMedia("(max-width: 767px)").matches) return;
        if (event.pointerType === "mouse" && event.button !== 0) return;
        if ((event.target as HTMLElement).closest("[data-no-swipe]")) return;
        const now = event.timeStamp;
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
        const stop = rowWidth * EDIT_STOP;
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
        else if (dx > 0 && (dx > w * EDIT_TRIGGER || (speed > FLICK_SPEED && dx > 30))) swipeEdit();
        else springBack();
    }

    /** გასრიალების შემდეგ ბრაუზერი „დაწკაპუნებას“ გზავნის — ქარდი ბმულია და პროდუქტზე არ უნდა გადავიდეს. */
    function blockNextClick() {
        const block = (event: MouseEvent) => { event.preventDefault(); event.stopPropagation(); };
        window.addEventListener("click", block, { capture: true, once: true });
        window.setTimeout(() => window.removeEventListener("click", block, { capture: true }), 350);
    }

    function onPointerCancel() {
        if (gesture.current?.axis === "x") springBack();
        gesture.current = null;
    }

    function closeEditor() {
        setEditing(false);
        if (phase === "edit") springBack();
    }

    const w = rowWidth;
    const right = offset > 0; // მარჯვნივ გაწეული — მარცხნივ ფერის / ზომის ფონი ჩანს
    const progress = Math.min(1, Math.abs(offset) / (w * (right ? EDIT_TRIGGER : DELETE_TRIGGER)));
    const armed = progress >= 1 || phase === "edit" || phase === "none" || phase === "out" || phase === "gone";
    const moving = phase === "drag" ? "none"
        : `transform ${SLIDE_MS}ms cubic-bezier(0.2, 0.8, 0.3, 1), opacity ${SLIDE_MS}ms ease`;
    const leaving = phase === "out" || phase === "gone";

    const variantText = <>
        <span className="inline-flex items-center gap-1.5"><span className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/10" style={{ backgroundColor: line.hex }} />{line.color}</span>
        {line.size && <span className="text-text-secondary">ზომა: <span className="font-semibold text-text-primary">{line.size}</span></span>}
    </>;

    return <li className="grid motion-reduce:transition-none" aria-hidden={phase === "gone" || undefined}
        style={{ gridTemplateRows: phase === "gone" ? "0fr" : "1fr", transition: `grid-template-rows ${COLLAPSE_MS}ms ease` }}>
        <div className="min-h-0">
            <div className="pb-3">
                <div ref={rowRef} className="relative isolate rounded-[24px]">
                    {/* ფონი გასრიალებისას (მხოლოდ ტელეფონზე): მარცხნივ ფერი / ზომა (ლაიმი) ან „არ აქვს“ (მუქი), მარჯვნივ წაშლა (წითელი). */}
                    {offset !== 0 && phase !== "out" && phase !== "gone" && <div className="absolute inset-0 -z-10 overflow-hidden rounded-[24px] md:hidden">
                        {right
                            ? <div className={`flex h-full items-center pl-3 ${editable ? "bg-[var(--shop-logo)] text-[#0f1c2e]" : "bg-[#0f1c2e] text-[var(--shop-logo)]"}`}>
                                <span className="flex flex-col items-center gap-1 text-center" style={{ width: w * EDIT_STOP - 18, opacity: 0.35 + progress * 0.65 }}>
                                    <Icon icon={editable ? (armed ? "solar:palette-round-bold" : "solar:palette-round-linear") : "solar:forbidden-circle-linear"}
                                        className={`h-7 w-7 transition-transform duration-150 ${phase === "none" ? "shop-heart-pop" : ""}`}
                                        style={{ transform: phase === "none" ? undefined : `scale(${0.75 + progress * 0.35})` }} aria-hidden="true" />
                                    <span className="text-[11px] font-bold leading-tight">{editable ? "ფერი / ზომა" : <>სხვა ფერი / ზომა<br />არ აქვს</>}</span>
                                </span>
                            </div>
                            : <div className="flex h-full items-center justify-end bg-delete pr-6 text-white">
                                <span className="flex flex-col items-center gap-1" style={{ opacity: 0.35 + progress * 0.65 }}>
                                    <Icon icon={armed ? "solar:trash-bin-trash-bold" : "solar:trash-bin-trash-linear"} className="h-7 w-7 transition-transform duration-150"
                                        style={{ transform: `scale(${0.75 + progress * 0.35})${armed ? " rotate(-8deg)" : ""}` }} aria-hidden="true" />
                                    <span className="text-xs font-bold">წაშლა</span>
                                </span>
                            </div>}
                    </div>}

                    <article onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}
                        className={`relative flex touch-pan-y gap-3 rounded-[24px] bg-surface p-2.5 shadow-[0_10px_28px_-16px_rgba(15,28,46,0.25)] transition-shadow hover:shadow-[0_14px_32px_-16px_rgba(15,28,46,0.35)] max-md:select-none sm:gap-4 sm:p-3 ${line.oldPrice ? "ring-2 ring-[var(--shop-logo)]" : "ring-1 ring-black/[0.04] dark:ring-white/[0.06]"}`}
                        style={{ transform: `translate3d(${offset}px,0,0)`, opacity: leaving ? 0 : 1, transition: moving }}>
                        <div className={`relative aspect-square w-24 shrink-0 self-start overflow-hidden rounded-[18px] bg-white sm:w-32 ${available ? "" : "opacity-50"}`}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {line.photoUrl ? <img src={line.photoUrl} alt="" loading="lazy" decoding="async" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
                                : <span className="absolute inset-0 flex items-center justify-center bg-background"><Icon icon="solar:gallery-linear" className="h-8 w-8 text-text-secondary opacity-40" /></span>}
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col py-1">
                            <div className="flex items-start gap-2">
                                <div className="min-w-0 flex-1">
                                    {/* მთელი ქარდი ბმულია: ::after ქარდს ფარავს, ღილაკები z-10-ით მის ზემოთაა. */}
                                    <Link href={href} draggable={false}
                                        className="line-clamp-2 break-words font-bold leading-snug outline-none after:absolute after:inset-0 after:rounded-[24px] after:content-[''] focus-visible:underline">{line.productName}</Link>
                                    <p className="truncate text-sm text-text-secondary">{line.businessName}</p>
                                </div>
                                <button type="button" onClick={remove} aria-label={`${line.productName} — კალათიდან წაშლა`} title="წაშლა"
                                    className="relative z-10 -mr-1 -mt-1 hidden h-9 w-9 shrink-0 items-center justify-center rounded-full text-delete transition hover:bg-delete hover:text-white focus-visible:bg-delete focus-visible:text-white md:flex">
                                    <Icon icon="solar:trash-bin-minimalistic-linear" className="h-5 w-5" aria-hidden="true" />
                                </button>
                            </div>
                            {editable
                                ? <button type="button" onClick={() => setEditing(true)} title="ფერის / ზომის შეცვლა"
                                    aria-label={`${line.color}${line.size ? `, ზომა ${line.size}` : ""} — ფერის / ზომის შეცვლა`}
                                    className="relative z-10 -ml-2 mt-1 flex max-w-full items-center gap-x-3 self-start rounded-full py-1 pl-2 pr-1.5 text-sm transition hover:bg-black/5 dark:hover:bg-white/10">
                                    {variantText}
                                    <Icon icon="solar:alt-arrow-down-linear" className="h-4 w-4 shrink-0 text-text-secondary" aria-hidden="true" />
                                    <span className="sr-only">— ფერის / ზომის შეცვლა</span>
                                </button>
                                : <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">{variantText}</p>}
                            {warning && <p className="mt-1 text-sm font-medium text-danger">{warning}</p>}
                            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                                {available ? <div data-no-swipe className="relative z-10 flex items-center rounded-full bg-black/[0.05] dark:bg-white/10">
                                    <button type="button" aria-label="რაოდენობის შემცირება" disabled={count <= 1}
                                        onClick={() => onQuantity(count - 1)} className={stepButton}>−</button>
                                    <span aria-live="polite" className="min-w-8 text-center font-semibold">{count}</span>
                                    <button type="button" aria-label="რაოდენობის გაზრდა" disabled={shownQuantity >= stock}
                                        onClick={() => onQuantity(count + 1)} className={stepButton}>+</button>
                                </div> : <span />}
                                {/* ფასდაკლებისას ძველი ჯამი გადახაზულია, ახალი ჯამის წინ. */}
                                <p className="flex items-baseline gap-2 text-lg font-bold text-[var(--shop-price,var(--color-text-primary))]">
                                    {available && line.oldPrice && <s className="text-sm font-medium text-text-secondary">{money(String(Number(line.oldPrice) * count))}</s>}
                                    {available ? <AnimatedPrice value={total} origin="right" /> : "—"}
                                </p>
                            </div>
                        </div>

                        {/* ტელეფონზე ურნა დამალულია და გასრიალება ეკრანის წამკითხველს ვერ მიუწვდება — მისთვის ღილაკი. */}
                        <span className="sr-only md:hidden">
                            <button type="button" onClick={remove}>კალათიდან წაშლა</button>
                        </span>
                    </article>
                </div>
            </div>
        </div>

        {editing && <CartVariantDialog line={line} onClose={closeEditor}
            onSave={variantId => { setEditing(false); onReplace(variantId); if (phase === "edit") springBack(); }} />}
    </li>;
}
