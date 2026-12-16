"use client";
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import ShopHeroNewYear from "@/components/shop/ShopHeroNewYear";

/** სლაიდი ამდენ ხანს ჩანს, სანამ თავისით შემდეგზე გადავა. */
const SLIDE_MS = 5000;
/** თითის გასმა ამაზე მეტი (px) → სლაიდის გადართვა. */
const SWIPE_PX = 40;

const number = new Intl.NumberFormat("en-US");

export type ShopHeroProps = {
    shops: number;
    products: number;
    sale: { products: number; maxPercent: number };
    shopLogos: { name: string; slug: string; logoUrl: string | null }[];
    // საახალწლო სლაიდი 1 დეკემბრიდან 7 იანვრამდე (getShopNewYearSeason). serverNow — სერვერის დრო პირველი რენდერისთვის.
    newYear: { year: number; startsAt: number; serverNow: number } | null;
};

/**
 * მთავარი გვერდის ჰერო: ლაიმისფერი ზოლის ქვემოთ, კატეგორიების ზოლის ზემოთ. სლაიდები თავისით იცვლება,
 * ჩერდება მაუსის მიტანისას / ფოკუსისას / თითით შეხებისას; ტელეფონზე თითით გადაისმება.
 * prefers-reduced-motion → თავისით არ მოძრაობს და ანიმაციის გარეშე გადაირთვება.
 */
export default function ShopHeroCarousel(props: ShopHeroProps) {
    const slides = buildSlides(props);
    const count = slides.length;
    // pos: ტრეკის პოზიცია. pos === count არის პირველი სლაიდის ასლი ბოლოში — ბოლოდან პირველზე წინ გადასვლისას
    // ტრეკი ამ ასლზე გადადის და მერე შეუმჩნევლად (ანიმაციის გარეშე) 0-ზე ბრუნდება, რომ ყველა სლაიდს უკან არ გადაურბინოს.
    const [pos, setPos] = useState(0);
    const [animate, setAnimate] = useState(true);
    // moving: ტრეკი ახლა მოძრაობს. გაჩერებულზე მხოლოდ მიმდინარე სლაიდი ჩანს — წინააღმდეგ შემთხვევაში წილადი პიქსელების
    // გამო მეზობელი სლაიდის 1px ზოლი კიდეზე რჩება (მაგ. ლაიმისფერი ხაზი მარცხნივ).
    const [moving, setMoving] = useState(false);
    const index = pos % Math.max(count, 1);
    const [paused, setPaused] = useState(false);
    const [reducedMotion, setReducedMotion] = useState(false);
    const touchStart = useRef<{ x: number; y: number } | null>(null);

    const next = useCallback(() => {
        if (reducedMotion) return setPos(current => (current + 1) % count);
        if (pos >= count) {
            // ასლზე ვდგავართ (transitionend არ მოვიდა, მაგ. ჩანართი დამალული იყო): ჯერ 0-ზე, მერე ანიმაციით 1-ზე.
            setAnimate(false);
            setPos(0);
            requestAnimationFrame(() => requestAnimationFrame(() => { setAnimate(true); setMoving(true); setPos(1 % count); }));
            return;
        }
        setAnimate(true);
        setMoving(true);
        setPos(pos + 1);
    }, [count, pos, reducedMotion]);

    const prev = useCallback(() => {
        if (reducedMotion) return setPos(current => (current - 1 + count) % count);
        if (pos % count !== 0) {
            setAnimate(true);
            setMoving(true);
            setPos((pos % count) - 1);
            return;
        }
        // პირველიდან უკან: ჯერ ანიმაციის გარეშე ბოლოს ასლზე, მერე ანიმაციით ბოლო სლაიდზე.
        setAnimate(false);
        setPos(count);
        requestAnimationFrame(() => requestAnimationFrame(() => { setAnimate(true); setMoving(true); setPos(count - 1); }));
    }, [count, pos, reducedMotion]);

    const goTo = (i: number) => {
        if (i === pos) return;
        setAnimate(true);
        if (!reducedMotion) setMoving(true);
        setPos(i);
    };

    useEffect(() => {
        const media = window.matchMedia("(prefers-reduced-motion: reduce)");
        const update = () => setReducedMotion(media.matches);
        update();
        media.addEventListener("change", update);
        return () => media.removeEventListener("change", update);
    }, []);

    useEffect(() => {
        if (paused || reducedMotion || count < 2) return;
        const timer = window.setTimeout(() => {
            if (document.visibilityState === "visible") next();
        }, SLIDE_MS);
        return () => window.clearTimeout(timer);
    }, [pos, paused, reducedMotion, count, next]);

    if (!count) return null;

    return <section aria-roledescription="carousel" aria-label="marteoShop სიახლეები" className="relative mx-auto w-[98%] pt-4 sm:pt-6"
        onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}>
        <div className="relative overflow-hidden rounded-[22px] sm:rounded-[30px]"
            onTouchStart={event => { touchStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; setPaused(true); }}
            onTouchEnd={event => {
                const start = touchStart.current;
                touchStart.current = null;
                setPaused(false);
                if (!start) return;
                const dx = event.changedTouches[0].clientX - start.x;
                const dy = event.changedTouches[0].clientY - start.y;
                if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) if (dx < 0) next(); else prev();
            }}>
            <div className={`flex ${animate && !reducedMotion ? "transition-transform duration-500 ease-out" : ""}`} style={{ transform: `translateX(-${pos * 100}%)` }}
                onTransitionEnd={event => {
                    if (event.target !== event.currentTarget) return;
                    setMoving(false);
                    if (pos !== count) return;
                    setAnimate(false);
                    setPos(0);
                }}>
                {slides.map((slide, i) => <div key={slide.key} role="group" aria-roledescription="slide" aria-label={`${i + 1} / ${count}`}
                    inert={i !== pos} className="w-full shrink-0" style={{ visibility: i === pos || moving ? "visible" : "hidden" }}>
                    {slide.node}
                </div>)}
                {count > 1 && <div aria-hidden="true" inert className="w-full shrink-0" style={{ visibility: pos === count || moving ? "visible" : "hidden" }}>{slides[0].node}</div>}
            </div>

            {/* დესკტოპზე ისრები სლაიდზე, მარცხნივ და მარჯვნივ შუაში (ტელეფონზე თითით გადაისმება). */}
            {count > 1 && <>
                <button type="button" onClick={prev} aria-label="წინა სლაიდი" className={`${arrowClass} left-3 lg:left-4`}>
                    <Icon icon="solar:alt-arrow-left-linear" className="h-5 w-5" aria-hidden="true" />
                </button>
                <button type="button" onClick={next} aria-label="შემდეგი სლაიდი" className={`${arrowClass} right-3 lg:right-4`}>
                    <Icon icon="solar:alt-arrow-right-linear" className="h-5 w-5" aria-hidden="true" />
                </button>
            </>}
        </div>

        {/* წერტილები ჰეროში „ამოჭრილ“ დაბალ ადგილას, ქვემოთ შუაში: წერტილების ქვედა ხაზი ჰეროს ქვედა კიდეზეა; ჭრილი overflow-hidden ბლოკის გარეთაა
            და 2px-ით ქვემოთ გადის, რომ მომრგვალებული კიდის ანტიალიასინგმა სლაიდის ზოლი ჭრილის ქვეშ არ აჩვენოს.
            ჭრილს გვერდის ფონის ფერი აქვს; გვერდებზე S-მრუდი (SVG) კიდიდან რბილად და ადრე იწყებს აწევას. */}
        {count > 1 && <div className="absolute -bottom-0.5 left-1/2 z-[2] flex -translate-x-1/2 items-end">
            <NotchSlope />
            <div className="flex h-[20px] items-end gap-1 bg-background px-1 pb-0.5 sm:h-[24px] sm:px-2">
                {slides.map((slide, i) => <button key={slide.key} type="button" onClick={() => goTo(i)}
                    aria-label={`სლაიდი ${i + 1}`} aria-current={i === index || undefined}
                    className="flex h-7 items-end px-0.5">
                    <span className={`block h-2 rounded-full transition-all sm:h-2.5 ${i === index ? "w-6 bg-[#0f1c2e] dark:bg-[#c4f000] sm:w-8" : "w-2 bg-text-secondary/40 hover:bg-text-secondary sm:w-2.5"}`} />
                </button>)}
            </div>
            <NotchSlope flip />
        </div>}
    </section>;
}

const arrowClass = "absolute top-1/2 z-[2] hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/25 text-white backdrop-blur-sm transition hover:bg-[#c4f000] hover:text-[#0f1c2e] focus-visible:outline-2 focus-visible:outline-[#c4f000] sm:flex";

function buildSlides({ shops, products, sale, shopLogos, newYear }: ShopHeroProps) {
    const slides: { key: string; node: ReactNode }[] = [];

    if (newYear) slides.push({ key: "new-year", node: <ShopHeroNewYear {...newYear} /> });

    if (sale.products > 0) slides.push({
        key: "sale",
        node: <Slide tone="lime" icon="solar:tag-price-bold"
            eyebrow="ფასდაკლებები"
            title={sale.maxPercent > 0 ? `-${sale.maxPercent}%-მდე` : "ფასდაკლებები"}
            text={`${number.format(sale.products)} პროდუქტი ფასდაკლებით — შეთავაზებები ქართული მაღაზიებისგან.`}
            cta={{ href: "/shop?view=sale", label: "ფასდაკლებების ნახვა" }} />,
    });

    if (shops > 0) slides.push({
        key: "shops",
        node: <Slide tone="light" icon="solar:shop-2-bold"
            eyebrow="ქართული ბიზნესები ერთ სივრცეში"
            title={`${number.format(shops)} მაღაზია · ${number.format(products)} პროდუქტი`}
            text="აღმოაჩინეთ მაღაზიები და მათი პროდუქცია."
            cta={{ href: "/shop?view=shops", label: "ყველა მაღაზია" }}
            extra={shopLogos.length > 0 && <ul className="mt-4 hidden items-center gap-2 sm:mt-5 sm:flex">
                {shopLogos.slice(0, 6).map(shop => <li key={shop.slug}>
                    <Link href={`/shop/${shop.slug}`} title={shop.name} aria-label={shop.name}
                        className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-white p-1 ring-2 ring-[#0f1c2e]/10 transition hover:ring-[#c4f000] sm:h-12 sm:w-12">
                        {shop.logoUrl
                            ? <img src={shop.logoUrl} alt="" className="h-full w-full object-contain" />
                            : <span className="text-sm font-bold text-[#0f1c2e]">{shop.name.slice(0, 1)}</span>}
                    </Link>
                </li>)}
            </ul>} />,
    });

    slides.push({
        key: "sell",
        node: <Slide tone="navy" icon="solar:shop-bold"
            eyebrow="ბიზნესებისთვის"
            title="გაყიდეთ თქვენი პროდუქცია marteoShop-ში"
            text="დაამატეთ პროდუქტები პირდაპირ მართეოდან — ცალკე საიტი არ გჭირდებათ."
            cta={{ href: "/register", label: "დაიწყეთ მართეოზე" }} />,
    });

    return slides;
}

const TONES = {
    navy: { box: "bg-[#0f1c2e] text-white", eyebrow: "text-[#c4f000]", text: "text-white/75", cta: "bg-[#c4f000] text-[#0f1c2e]", icon: "bg-[#c4f000] text-[#0f1c2e]" },
    lime: { box: "bg-[#c4f000] text-[#0f1c2e]", eyebrow: "text-[#0f1c2e]/70", text: "text-[#0f1c2e]/80", cta: "bg-[#0f1c2e] text-[#c4f000]", icon: "bg-[#0f1c2e] text-[#c4f000]" },
    light: { box: "bg-[#dfe6ee] text-[#0f1c2e] dark:bg-[#16263c] dark:text-white", eyebrow: "text-[#0f1c2e]/65 dark:text-white/65", text: "text-[#0f1c2e]/75 dark:text-white/75", cta: "bg-[#0f1c2e] text-white", icon: "bg-[#0f1c2e] text-[#c4f000]" },
} as const;

function Slide({ tone, eyebrow, title, text, cta, icon, decor, extra }: {
    tone: keyof typeof TONES;
    eyebrow: string;
    title: string;
    text: string;
    icon: string;
    cta?: { href: string; label: string };
    decor?: ReactNode;
    extra?: ReactNode;
}) {
    const t = TONES[tone];
    return <div className={`relative flex h-[264px] items-center overflow-hidden pb-10 sm:h-[280px] sm:pb-8 lg:h-[320px] lg:pb-6 ${t.box}`}>
        {decor}
        {/* დიდი დეკორატიული ხატულა მარჯვნივ (ტელეფონზე პატარა და ნაწილობრივ ჩამალული). */}
        <div aria-hidden="true" className={`absolute -right-7 -top-7 flex h-28 w-28 items-center justify-center rounded-full opacity-90 sm:right-20 sm:top-1/2 sm:h-48 sm:w-48 sm:-translate-y-1/2 lg:right-28 lg:h-56 lg:w-56 ${t.icon}`}>
            <Icon icon={icon} className="h-10 w-10 -translate-x-2 translate-y-2 sm:h-24 sm:translate-x-0 sm:translate-y-0 sm:w-24 lg:h-28 lg:w-28" />
        </div>
        <div className="relative z-[1] max-w-[88%] px-5 sm:max-w-[60%] sm:px-20 lg:px-24">
            {/* ტელეფონზე სათაური მარჯვენა ზედა წრეს არ უნდა შეეხოს. */}
            <p className={`pr-16 text-xs font-semibold uppercase tracking-wide sm:pr-0 sm:text-sm ${t.eyebrow}`}>{eyebrow}</p>
            <h2 className="mt-1.5 pr-16 text-xl font-bold leading-tight sm:pr-0 sm:text-2xl lg:text-4xl">{title}</h2>
            <p className={`mt-2 line-clamp-2 text-sm sm:text-base ${t.text}`}>{text}</p>
            {extra}
            {cta && <Link href={cta.href} className={`mt-4 inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition hover:brightness-95 sm:mt-5 sm:h-11 sm:px-5 ${t.cta}`}>
                {cta.label}<Icon icon="solar:arrow-right-linear" className="h-4 w-4" aria-hidden="true" />
            </Link>}
        </div>
    </div>;
}

/** ჭრილის ერთი გვერდი: ჰეროს კიდიდან ჭრილის სიმაღლემდე რბილი S-მრუდი (ქვემოთაც და ზემოთაც ჰორიზონტალურად ერთდება). */
function NotchSlope({ flip = false }: { flip?: boolean }) {
    return <svg aria-hidden="true" viewBox="0 0 40 22" preserveAspectRatio="none"
        className={`hero-notch-slope -mx-px block h-[20px] w-8 sm:h-[24px] sm:w-11 ${flip ? "-scale-x-100" : ""}`}>
        <path d="M0 22 C18 22 20 0 40 0 L40 22 Z" />
    </svg>;
}
