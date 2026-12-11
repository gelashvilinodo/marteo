"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Icon } from "@iconify/react";

// სერვერზე useLayoutEffect გაფრთხილებას იძლევა — იქ ჩვეულებრივი useEffect.
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * პროდუქტის აღწერა: დახურულზე მხოლოდ 2 ხაზი ჩანს (ბოლოს „…“), ღილაკით ანიმაციით იშლება სრულად.
 * ხაზები იზომება ბრაუზერში (ResizeObserver), ამიტომ ტელეფონზე და დიდ ეკრანზე თავისით სწორად იჭრება;
 * თუ ტექსტი 2 ხაზში ეტევა, ღილაკი არ ჩანს. ტელეფონზე თავად ტექსტზე დაჭერაც ხსნის / კეცავს.
 * დაკეცვისას გვერდი აღწერის დასაწყისზე ბრუნდება (ტელეფონზეც და დიდ ეკრანზეც), რომ მომხმარებელი არ დაიკარგოს.
 */
export default function ShopDescription({ text }: { text: string }) {
    const [open, setOpen] = useState(false);
    const [clamped, setClamped] = useState(true);    // line-clamp ჩართულია (დახურული ან იხურება)
    const [overflows, setOverflows] = useState(false);
    const wrapRef = useRef<HTMLDivElement>(null);
    const textRef = useRef<HTMLParagraphElement>(null);
    const stopRef = useRef<(() => void) | null>(null);   // მიმდინარე ანიმაციის გაჩერება
    const id = useId();

    // დახურულ მდგომარეობაში ვამოწმებთ, ტექსტი 2 ხაზს სცდება თუ არა (სიგანის ცვლილებაზეც).
    useIsoLayoutEffect(() => {
        const el = textRef.current;
        if (!el || !clamped) return;
        const check = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
        check();
        const observer = new ResizeObserver(check);
        observer.observe(el);
        return () => observer.disconnect();
    }, [clamped, text]);

    const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // გაშლა: სიმაღლე 2 ხაზიდან სრულზე.
    const grow = (wrap: HTMLElement, from: number, to: number) => {
        stopRef.current?.();
        if (reduceMotion()) return;
        // 0.5–0.8 წმ: გრძელ ტექსტს ცოტა მეტი დრო, რომ ჩამოშლა თვალით ჩანდეს.
        const duration = Math.min(800, Math.max(500, 350 + Math.abs(to - from) / 3));
        const anim = wrap.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration, easing: "cubic-bezier(0.33, 1, 0.68, 1)" });
        wrap.style.overflow = "hidden";
        const end = () => { wrap.style.overflow = ""; stopRef.current = null; };
        anim.onfinish = end;
        stopRef.current = () => { anim.cancel(); end(); };
    };

    /**
     * დაკეცვა: ტექსტის დაპატარავება და აღწერის დასაწყისზე ასქროლვა ერთ კადრებში, ერთი და იგივე რიტმით —
     * ასე გვერდი არ „ხტება“ (ცალ-ცალკე ანიმაციისას ქვემოთა შიგთავსი მაღლა ამოდიოდა სქროლამდე).
     * სქროლავს #shop-scroll (ჰედერი მის გარეთაა); ქვემოთ არასდროს ვსქროლავთ.
     */
    const shrink = (wrap: HTMLElement, from: number, to: number, done: () => void) => {
        stopRef.current?.();
        const scroller = wrap.closest<HTMLElement>("#shop-scroll") ?? (document.scrollingElement as HTMLElement);
        const start = wrap.closest("section") ?? wrap;
        const scrollerTop = scroller === document.scrollingElement ? 0 : scroller.getBoundingClientRect().top;
        const scrollFrom = scroller.scrollTop;
        const scrollTo = Math.max(0, Math.min(scrollFrom, scrollFrom + start.getBoundingClientRect().top - scrollerTop - 16));
        if (reduceMotion()) { done(); scroller.scrollTop = scrollTo; return; }

        // გრძელ მანძილს ცოტა მეტი დრო, მაგრამ არასდროს ნელა.
        const duration = Math.min(700, Math.max(380, 260 + (Math.abs(from - to) + Math.abs(scrollFrom - scrollTo)) / 6));
        const ease = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const behavior = scroller.style.scrollBehavior;
        scroller.style.scrollBehavior = "auto";
        wrap.style.overflow = "hidden";
        wrap.style.height = `${from}px`;
        let frame = 0;
        const t0 = performance.now();
        const end = () => {
            cancelAnimationFrame(frame);
            wrap.style.height = ""; wrap.style.overflow = ""; scroller.style.scrollBehavior = behavior;
            stopRef.current = null;
        };
        const step = (now: number) => {
            const t = Math.min(1, (now - t0) / duration), e = ease(t);
            wrap.style.height = `${from + (to - from) * e}px`;
            scroller.scrollTop = scrollFrom + (scrollTo - scrollFrom) * e;
            if (t < 1) frame = requestAnimationFrame(step);
            // ჯერ clamp („…“) DOM-ში, მერე ვხსნით ფიქსირებულ სიმაღლეს — თორემ ერთი კადრით სრული ტექსტი გაიელვებდა.
            else { done(); end(); }
        };
        frame = requestAnimationFrame(step);
        stopRef.current = end;
    };

    const toggle = () => {
        const wrap = wrapRef.current, el = textRef.current;
        if (!wrap || !el) return;
        const from = wrap.getBoundingClientRect().height;
        if (!open) {
            // გაშლა: clamp-ს ვხსნით, ვზომავთ სრულ სიმაღლეს და 2 ხაზიდან მასზე ვაანიმირებთ.
            el.style.webkitLineClamp = "unset";
            const to = wrap.getBoundingClientRect().height;
            el.style.webkitLineClamp = "";
            setOpen(true);
            setClamped(false);
            grow(wrap, from, to);
        } else {
            // დაკეცვა: სრული სიმაღლიდან 2 ხაზზე + დასაწყისზე დაბრუნება, ბოლოს ისევ clamp („…“).
            const line = parseFloat(getComputedStyle(el).lineHeight) || el.clientHeight;
            setOpen(false);
            shrink(wrap, from, line * 2, () => flushSync(() => setClamped(true)));
        }
    };

    useEffect(() => () => stopRef.current?.(), []);

    // ტელეფონზე (lg-ზე ნაკლები) ტექსტზე დაჭერა = ღილაკი. დიდ ეკრანზე არა — იქ ტექსტის მონიშვნა არ უნდა შეგვეშალოს.
    const tapText = () => {
        if (!(overflows || !clamped) || window.matchMedia("(min-width: 1024px)").matches) return;
        if (window.getSelection()?.toString()) return;
        toggle();
    };

    return (
        <div>
            <div ref={wrapRef} id={id} onClick={tapText} className={overflows || !clamped ? "cursor-pointer lg:cursor-auto" : ""}>
                <p ref={textRef} className={`whitespace-pre-line break-words text-text-secondary ${clamped ? "line-clamp-2" : ""}`}>{text}</p>
            </div>
            {(overflows || !clamped) && (
                <button type="button" onClick={toggle} aria-expanded={open} aria-controls={id}
                    className="mt-2 inline-flex items-center gap-1 rounded-lg py-1 text-sm font-semibold text-text-primary underline-offset-4 transition hover:underline active:scale-95 motion-reduce:transition-none">
                    {open ? "ნაკლების ნახვა" : "სრულად ნახვა"}
                    <Icon icon="solar:alt-arrow-down-linear" aria-hidden
                        className={`h-4 w-4 transition-transform duration-300 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
                </button>
            )}
        </div>
    );
}
