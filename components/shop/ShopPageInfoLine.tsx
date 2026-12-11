"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "@iconify/react";
import ShopLine from "@/components/shop/ShopLine";
import "./shop-info-line.css";

const number = new Intl.NumberFormat("en-US");

/**
 * ერთი მაღაზიის გვერდის ლაიმისფერი ზოლი: მარცხნივ კატეგორიები, პროდუქტები, ფასდაკლებები; მარჯვნივ — რა წლიდანაა მართეოზე.
 * თუ ეკრანზე ეტევა, დგას. თუ არ ეტევა (ვიწრო ტელეფონი), დაუსრულებლად მოძრაობს მარცხნივ, როგორც მთავარი გვერდის ზოლი.
 */
export default function ShopPageInfoLine({ categories, products, discounts, joinedYear }: {
    categories: number; products: number; discounts: number; joinedYear: number;
}) {
    // ზოლი portal-ით ჩნდება ჩატვირთვის შემდეგ, ამიტომ ელემენტებს state-ში ვიჭერთ (ref პირველ ეფექტზე ჯერ ცარიელია).
    const [container, setContainer] = useState<HTMLDivElement | null>(null);
    const [content, setContent] = useState<HTMLDivElement | null>(null);
    const [moving, setMoving] = useState(false);

    // ზოლის ბუნებრივი სიგანე (უხილავი ასლი) ედრება ხელმისაწვდომ სიგანეს; ხელახლა ეკრანის ზომის შეცვლისას
    // და როცა ქართული ფონტი ჩაიტვირთება (ტექსტი განიერდება).
    useEffect(() => {
        if (!container || !content) return;
        const check = () => {
            const style = getComputedStyle(container);
            const room = container.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
            setMoving(content.getBoundingClientRect().width > room);
        };
        check();
        const observer = new ResizeObserver(check);
        observer.observe(container);
        observer.observe(content);
        void document.fonts?.ready.then(check);
        return () => observer.disconnect();
    }, [container, content]);

    const left = <>
        <Item icon="solar:widget-4-linear">{number.format(categories)} კატეგორია</Item>
        <Dot />
        <Item icon="solar:box-linear">{number.format(products)} პროდუქტი</Item>
        {discounts > 0 && <><Dot /><Item icon="solar:tag-price-linear">{number.format(discounts)} ფასდაკლება</Item></>}
    </>;
    const right = <Item icon="solar:calendar-linear">მართეოზე {joinedYear} წლიდან</Item>;

    return <ShopLine>
        <div ref={setContainer} className="relative mx-auto h-8 max-w-7xl overflow-hidden px-4 sm:px-6">
            {/* საზომი: ყველაფერი ერთ ხაზზე, უხილავად. */}
            <div ref={setContent} aria-hidden="true" className="invisible absolute flex w-max items-center gap-6">
                <span className="flex items-center gap-3">{left}</span>{right}
            </div>

            {moving
                ? <div className="shop-marquee -mx-4 h-full overflow-hidden sm:-mx-6">
                    <div className="shop-marquee-track flex h-full w-max">
                        {[0, 1].map(copy => <p key={copy} aria-hidden={copy === 1 || undefined}
                            className="flex min-w-[100vw] shrink-0 items-center justify-around gap-3 pr-6">
                            {left}<Dot />{right}
                        </p>)}
                    </div>
                </div>
                : <div className="flex h-full items-center justify-between gap-6">
                    <p className="flex items-center gap-3">{left}</p>
                    <p>{right}</p>
                </div>}
        </div>
    </ShopLine>;
}

function Dot() {
    return <span aria-hidden="true" className="opacity-50">·</span>;
}

function Item({ icon, children }: { icon: string; children: ReactNode }) {
    return <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <Icon icon={icon} className="h-4 w-4 shrink-0" aria-hidden="true" />{children}
    </span>;
}
