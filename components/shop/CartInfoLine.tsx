"use client";

import { useRef } from "react";
import { Icon } from "@iconify/react";
import { Item } from "@/components/shop/SavedInfoLine";
import { useAutoScrollLine } from "@/components/shop/useAutoScrollLine";
import ShopLine from "@/components/shop/ShopLine";

/** გადახდის საშუალებები ზოლზე: ბრენდის ლოგო თეთრ პატარა ფირფიტაზე, როგორც გადახდის გვერდებზეა მიღებული. */
const PAYMENT_LOGOS = [
    { icon: "logos:visa", name: "Visa" },
    { icon: "logos:mastercard", name: "Mastercard" },
    { icon: "logos:amex", name: "American Express" },
    { icon: "logos:apple-pay", name: "Apple Pay" },
    { icon: "logos:google-pay", name: "Google Pay" },
];

/**
 * კალათის ლაიმისფერი ზოლი ჰედერის ქვემოთ: დაცული გადახდა და გადახდის საშუალებები.
 * დესკტოპი: მარცხნივ ტექსტი, მარჯვნივ ლოგოები. ტელეფონი: დაუსრულებლად მოძრავი ზოლი + ჟესტების მინიშნება
 * („← წაშლა · ფერი / ზომა →“), როგორც შენახულებში.
 */
export default function CartInfoLine() {
    return <ShopLine><CartInfoLineContent /></ShopLine>;
}

function CartInfoLineContent() {
    const scrollRef = useRef<HTMLDivElement>(null);
    useAutoScrollLine(scrollRef);

    const dot = <span aria-hidden="true" className="opacity-50">·</span>;
    const safety = <>
        <Item icon="solar:lock-keyhole-minimalistic-linear">დაცული გადახდა</Item>
        {dot}
        <Item icon="solar:shield-check-linear">ბარათის მონაცემები მაღაზიას არ ეგზავნება</Item>
    </>;
    const logos = <span className="inline-flex items-center gap-1.5">
        {PAYMENT_LOGOS.map(logo => <span key={logo.name} title={logo.name}
            className="flex h-5 min-w-8 items-center justify-center rounded-[5px] bg-white px-1.5 shadow-[0_1px_2px_rgba(15,28,46,0.18)]">
            <Icon icon={logo.icon} className="h-3 w-auto max-w-9" aria-hidden="true" />
            <span className="sr-only">{logo.name}</span>
        </span>)}
    </span>;

    return <>
        {/* დესკტოპი */}
        <div className="mx-auto hidden h-8 max-w-6xl items-center justify-between px-4 sm:px-6 md:flex">
            <p className="flex items-center gap-3">{safety}</p>
            <p className="flex items-center gap-2.5"><span className="hidden lg:inline">გადახდა:</span>{logos}</p>
        </div>

        {/* ტელეფონი: სქროლადი დაუსრულებელი ზოლი; მეორე ასლი მხოლოდ ვიზუალისთვისაა. */}
        {/* relative: ლოგოების sr-only (absolute) ტექსტები ამ ყუთს არ უნდა გასცდეს — თორემ მთელი გვერდი სიგანეში იზრდება. */}
        <div ref={scrollRef} className="relative h-8 overflow-x-auto overscroll-x-contain [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden">
            <div className="flex h-full w-max">
                {[0, 1].map(copy => <p key={copy} aria-hidden={copy === 1 || undefined}
                    className="flex min-w-[100vw] shrink-0 items-center justify-around gap-5 pr-5">
                    {safety}
                    {dot}
                    {logos}
                    {dot}
                    <Item icon="solar:arrow-left-linear">წაშლა</Item>
                    {dot}
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">ფერი / ზომა<Icon icon="solar:arrow-right-linear" className="h-4 w-4 shrink-0" aria-hidden="true" /></span>
                </p>)}
            </div>
        </div>
    </>;
}
