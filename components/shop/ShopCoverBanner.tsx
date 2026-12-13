/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from "react";
import Link from "next/link";

/**
 * მაღაზიის ქავერი: დაბალი, განიერი ფოტო; ქვედა მარცხენა კუთხეში ფონიან კონტეინერში ლოგო და სახელი,
 * რომ ფოტომ კითხვადობა არ შეუშალოს. იყენებს მაღაზიის გვერდი (/shop/<slug>) და დაფის წინასწარი ხედი.
 * სიგანეს მშობელი ადგენს; სიმაღლე ფოტოს თანაფარდობით: ტელეფონზე 2:1, დიდ ეკრანზე 4:1.
 * href — ლოგო და სახელი ღილაკია, მაღაზიის მთავარ გვერდზე აბრუნებს (კატეგორიიდან / ძებნიდან).
 * topLeft / topRight — მაღაზიის გვერდზე ზედა კუთხეებში (ლოკაცია, სოციალური ქსელები); შიგთავსის კიდეებთან სწორდება.
 * bleed — მაღაზიის გვერდზე: ეკრანის მთელი სიგანე, მომრგვალების გარეშე; ლოგო გვერდის შიგთავსის მარცხენა კიდესთან სწორდება.
 */
export default function ShopCoverBanner({ name, logoUrl, coverUrl, subtitle, headingId, as: Heading = "h1", bleed = false, href, topLeft, topRight }: {
    name: string;
    logoUrl: string | null;
    coverUrl: string;
    subtitle?: string;
    headingId?: string;
    as?: "h1" | "p";
    bleed?: boolean;
    href?: string;
    topLeft?: ReactNode;
    topRight?: ReactNode;
}) {
    const boxClass = `flex items-center ${bleed ? "w-fit max-w-full" : "absolute bottom-2.5 left-2.5 max-w-[calc(100%-1.25rem)] sm:bottom-4 sm:left-4"} gap-2.5 rounded-2xl bg-surface/90 p-1.5 pr-4 shadow-lg backdrop-blur-md sm:gap-3 sm:p-2 sm:pr-5 ${href ? "transition hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2" : ""}`;
    const inner = <>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface sm:h-14 sm:w-14">
                {logoUrl ? <img src={logoUrl} alt="" className="h-full w-full object-contain" />
                    : <span aria-hidden="true" className="text-lg font-bold text-accent sm:text-xl">{Array.from(name)[0]}</span>}
            </span>
            <div className="min-w-0">
                <Heading id={headingId} className="truncate text-base font-bold text-text-primary sm:text-xl">{name}</Heading>
                {subtitle && <p className="truncate text-xs text-text-secondary sm:text-sm">{subtitle}</p>}
            </div>
    </>;
    const box = href
        ? <Link href={href} className={boxClass}>{inner}</Link>
        : <div className={boxClass}>{inner}</div>;

    return <div className={`relative w-full overflow-hidden bg-surface ${bleed ? "aspect-[2/1] max-h-[440px] sm:aspect-[3/1] lg:aspect-[4/1]" : "aspect-[2/1] rounded-2xl sm:aspect-[3/1] lg:aspect-[4/1]"}`}>
        <img src={coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
        {(topLeft || topRight) && <div className={`absolute inset-x-0 top-0 flex items-start justify-between gap-2 ${bleed ? "mx-auto max-w-7xl px-4 pt-3 sm:px-6 sm:pt-5" : "p-2.5 sm:p-4"}`}>
            <div className="min-w-0">{topLeft}</div>
            <div className="shrink-0">{topRight}</div>
        </div>}
        {bleed ? <div className="absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-4 pb-3 sm:px-6 sm:pb-5">{box}</div> : box}
    </div>;
}
