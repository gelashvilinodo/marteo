"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";

/**
 * ქარდის ფოტოები: თითით გადაფურცვლა (scroll-snap), კომპიუტერზე — ისრები hover-ზე.
 * ჩატვირთვა ეტაპობრივია, რომ გვერდი არ დამძიმდეს:
 * - თავიდან მხოლოდ პირველი ფოტო იტვირთება (როგორც ადრე);
 * - ქარდი ეკრანზე რომ გამოჩნდება, წინასწარ მეორეც იტვირთება — პირველ გადაფურცვლაზე უკვე მზადაა;
 * - შემდეგ ყოველთვის ერთით წინ: N-ე ფოტოზე ყოფნისას N+1 იტვირთება. ვინც არ ფურცლავს, დანარჩენს არ ტვირთავს.
 * ფოტოზე დაჭერა პროდუქტის გვერდზე გადადის (ქარდის ბმული ფოტოს ქვეშაა, ამიტომ თითო ფოტოს თავისი ბმული აქვს).
 */
export default function CardPhotoStrip({ photos, href }: { photos: string[]; href: string }) {
    const scroller = useRef<HTMLDivElement>(null);
    const [index, setIndex] = useState(0);
    // ამ ნომრამდე (ჩათვლით) ფოტოებს src აქვს.
    const [loadedUpTo, setLoadedUpTo] = useState(0);
    const many = photos.length > 1;

    // ეკრანთან მიახლოებისას მეორე ფოტოს წინასწარ ჩატვირთვა.
    useEffect(() => {
        const node = scroller.current;
        if (!node || !many) return;
        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) {
                setLoadedUpTo(value => Math.max(value, 1));
                observer.disconnect();
            }
        }, { rootMargin: "200px" });
        observer.observe(node);
        return () => observer.disconnect();
    }, [many]);

    function onScroll() {
        const node = scroller.current;
        if (!node || !node.clientWidth) return;
        const current = Math.round(node.scrollLeft / node.clientWidth);
        setIndex(current);
        setLoadedUpTo(value => Math.max(value, Math.min(current + 1, photos.length - 1)));
    }

    function go(step: number) {
        const node = scroller.current;
        if (!node) return;
        const target = Math.max(0, Math.min(photos.length - 1, index + step));
        // ისრით გადასვლისას ფოტო უკვე ჩამოტვირთული უნდა იყოს, თორემ ცარიელ ფონს ვაჩვენებთ.
        setLoadedUpTo(value => Math.max(value, Math.min(target + 1, photos.length - 1)));
        node.scrollTo({ left: target * node.clientWidth, behavior: "smooth" });
    }

    if (!photos.length) return <span className="absolute inset-0 flex items-center justify-center bg-background text-text-secondary">
        <Icon icon="solar:gallery-linear" className="h-10 w-10 opacity-40" />
    </span>;

    return <>
        <div ref={scroller} onScroll={many ? onScroll : undefined}
            className="shop-card-photos absolute inset-0 z-[2] flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain">
            {photos.map((url, i) => <Link key={url} href={href} tabIndex={-1} aria-hidden={i > 0 ? true : undefined} draggable={false}
                className="relative h-full w-full shrink-0 snap-start snap-always overflow-hidden bg-background">
                {/* lazy — ეკრანამდე ჩამოსვლამდე არ იტვირთება; src არ აქვს, სანამ მასთან არ მიხვალ. */}
                {i <= loadedUpTo ? <CardPhoto url={url} /> : <PhotoPlaceholder />}
            </Link>)}
        </div>

        {many && <>
            {/* კომპიუტერზე (მაუსით) ისრები hover-ზე; ტელეფონზე არ ჩანს — იქ თითით ფურცლავ. */}
            {index > 0 && <button type="button" onClick={() => go(-1)} aria-label="წინა ფოტო" tabIndex={-1}
                className="absolute left-2 top-1/2 z-[3] hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-[#0f1c2e]/55 text-white opacity-0 backdrop-blur-md transition hover:bg-[#0f1c2e]/75 group-hover:opacity-100 [@media(hover:hover)]:flex">
                <Icon icon="solar:alt-arrow-left-linear" className="h-4 w-4" aria-hidden="true" />
            </button>}
            {index < photos.length - 1 && <button type="button" onClick={() => go(1)} aria-label="შემდეგი ფოტო" tabIndex={-1}
                className="absolute right-2 top-1/2 z-[3] hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-[#0f1c2e]/55 text-white opacity-0 backdrop-blur-md transition hover:bg-[#0f1c2e]/75 group-hover:opacity-100 [@media(hover:hover)]:flex">
                <Icon icon="solar:alt-arrow-right-linear" className="h-4 w-4" aria-hidden="true" />
            </button>}
        </>}
    </>;
}

/** ფოტოს ადგილი, სანამ ჩაიტვირთება: მოციმციმე ფონი (იგივე ნაცრისფერი, რაც ჩონჩხებს აქვს). ზომა უკვე დაკავებულია — არაფერი ხტება. */
const PhotoPlaceholder = () => <span aria-hidden="true" className="absolute inset-0 animate-pulse bg-border/60 motion-reduce:animate-none" />;

/**
 * ქარდის ერთი ფოტო: სახელი და ფასი უკვე ჩანს, ფოტო კი ჩატვირთვისას ნაზად ჩნდება მოციმციმე ფონის ნაცვლად.
 * ბრაუზერის ქეშიდან (ან React-ის ჩართვამდე) უკვე ჩატვირთულ ფოტოს onLoad აღარ მოუვა — ამას ref ამოწმებს.
 */
function CardPhoto({ url }: { url: string }) {
    const [loaded, setLoaded] = useState(false);
    return <>
        {!loaded && <PhotoPlaceholder />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" loading="lazy" decoding="async" draggable={false}
            ref={img => { if (img?.complete && img.naturalWidth) setLoaded(true); }}
            onLoad={() => setLoaded(true)} onError={() => setLoaded(true)}
            className={`absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.03] motion-reduce:transition-none ${loaded ? "opacity-100" : "opacity-0"}`} />
    </>;
}
