"use client";

import { Suspense, useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { usePathname, useSearchParams } from "next/navigation";

const MAX_BOUNCE = 28;   // მაქსიმუმ რამდენ პიქსელზე გადაიწევა გვერდი კიდეზე
const DURATION_MS = 320; // გადაწევა + დაბრუნება ერთად
const REARM_MS = 220;    // ამდენ ხანს ბორბალი უნდა გაჩერდეს, რომ კიდეზე ისევ „ირხეოდეს“

/**
 * მაღაზიის სქროლის ზოლი ჰედერის ქვემოთ. ჩაშენებულ ზამბარისებრ მოძრაობას ყველა ბრაუზერი შიდა ზოლზე არ აკეთებს
 * (მაგ. Chrome Mac-ზე), ამიტომ მაუსის / ტრეკპადის ბორბალზე თავად ვაკეთებთ: კიდეზე შეჯახებისას შიგთავსი მოკლედ
 * გადაიწევა და მაშინვე ბრუნდება, მომხმარებელი ბორბალს აგრძელებს თუ არა. ჰედერი ამ ზოლის გარეთაა და არ ინძრევა.
 * ტელეფონზე (თითით სქროლი) ოპერაციული სისტემის საკუთარი მოძრაობა რჩება: iPhone-ზე ზამბარა, Android-ზე „გაჭიმვა“.
 */
// ამ გვერდებზე ფუტერი არ ჩანს: კალათა და ყიდვა ყიდვაზეა ორიენტირებული, ბოლოში ზედმეტი ბმულები არ სჭირდება.
const NO_FOOTER = new Set(["/shop/cart", "/shop/buy"]);
const NO_FOOTER_PREFIX = ["/shop/buy/"];

export default function ShopScrollArea({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
    const pathname = usePathname();
    const showFooter = !NO_FOOTER.has(pathname) && !NO_FOOTER_PREFIX.some(prefix => pathname.startsWith(prefix));
    const scrollRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const scroller = scrollRef.current;
        const content = contentRef.current;
        if (!scroller || !content || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

        let armed = true;
        let rearm: ReturnType<typeof setTimeout> | undefined;

        const onWheel = (event: WheelEvent) => {
            // ღია მენიუს / ძებნის დროს ზოლი ჩაკეტილია; ჰორიზონტალურ და ზუმის მოძრაობას არ ვეხებით.
            if (scroller.style.overflow === "hidden" || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
            const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? scroller.clientHeight : 1);
            const atTop = delta < 0 && scroller.scrollTop <= 0;
            const atBottom = delta > 0 && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;
            if (!atTop && !atBottom) return;

            // კიდეზე ერთი რხევა; შემდეგი მხოლოდ მას მერე, რაც ბორბალი ცოტა ხნით გაჩერდება (ტრეკპადის ინერციაც ჩათვლით).
            clearTimeout(rearm);
            rearm = setTimeout(() => { armed = true; }, REARM_MS);
            if (!armed) return;
            armed = false;

            // რაც უფრო სწრაფად მივიდა კიდემდე, მით მეტად გადაიწევა (მაგრამ არასდროს MAX_BOUNCE-ზე მეტად).
            const distance = Math.min(MAX_BOUNCE, 8 + Math.abs(delta) * 0.35) * (atTop ? 1 : -1);
            content.animate([
                { transform: "translate3d(0, 0, 0)", easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" },
                { transform: `translate3d(0, ${distance.toFixed(1)}px, 0)`, offset: 0.35, easing: "cubic-bezier(0.4, 0, 0.2, 1)" },
                { transform: "translate3d(0, 0, 0)" },
            ], { duration: DURATION_MS });
        };

        scroller.addEventListener("wheel", onWheel, { passive: true });
        return () => {
            scroller.removeEventListener("wheel", onWheel);
            clearTimeout(rearm);
        };
    }, []);

    // overflow-x-hidden: overflow-y-auto მარტო ჰორიზონტალურ სქროლსაც რთავს — კალათის ქარდი მარჯვნივ რომ გადის,
    // გვერდი გვერდულად აღარ უნდა სქროლავდეს (გასრიალების ანიმაციაც ამით ფუჭდებოდა).
    return <div id="shop-scroll" ref={scrollRef} className="shop-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        {/* მოკლე გვერდზეც ფუტერი ეკრანის ბოლოში დგას: შიგთავსი სულ მცირე სქროლის ზოლის სიმაღლისაა. */}
        <Suspense fallback={null}><ScrollToTopOnNavigate scrollRef={scrollRef} /></Suspense>
        <div ref={contentRef} className="flex min-h-full flex-col">
            <div className="flex-1">{children}</div>
            {showFooter && footer}
        </div>
    </div>;
}

/**
 * სხვა გვერდზე გადასვლისას სქროლის ზოლი მაშინვე ზემოთ ადის — ჩონჩხის (loading.tsx) გამოჩენისთანავე, და არა მაშინ,
 * როცა გვერდი ჩაიტვირთება. Next.js ზემოთ მხოლოდ ნამდვილი გვერდის მოსვლისას გადადის, ამიტომ მთავარი გვერდის ბოლოდან
 * გადასვლისას ჯერ ფუტერი ჩანდა და მერე გვერდი ზემოთ „ხტებოდა“.
 * უკან დაბრუნებისას ადგილს ShopInfiniteGrid თავად აღადგენს (ეს მასზე ადრე ხდება).
 */
function ScrollToTopOnNavigate({ scrollRef }: { scrollRef: RefObject<HTMLDivElement | null> }) {
    const pathname = usePathname();
    const search = useSearchParams().toString();
    const first = useRef(true);
    useLayoutEffect(() => {
        if (first.current) { first.current = false; return; }
        scrollRef.current?.scrollTo({ top: 0 });
    }, [pathname, search, scrollRef]);
    return null;
}
