"use client";

import { Icon } from "@iconify/react";
import { money } from "@/lib/marteoshop/money";
import type { ShopDeliveryQuote } from "@/lib/marteoshop/delivery";

const gel = (value: number) => money(String(value));

/**
 * კალათის მაღაზიის ბლოკის ქვედა ხაზი: ამ მაღაზიის მიწოდება არჩეულ ადგილზე.
 * უფასომდე თუ ცოტა აკლია — ლაიმისფერი ზოლი და „კიდევ X ₾ და მიწოდება უფასოა“.
 */
export default function CartShopDelivery({ quote, subtotal, freeFrom, zoneLabel }: {
    quote: ShopDeliveryQuote; subtotal: number; freeFrom: string | null; zoneLabel: string | null;
}) {
    if (quote.kind === "nothing") return null;
    const line = (icon: string, text: string, tone = "text-text-secondary", price?: string) => <p className={`flex items-center gap-2 text-sm ${tone}`}>
        <Icon icon={icon} className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1">{text}</span>
        {price && <span className="shrink-0 font-semibold text-text-primary">{price}</span>}
    </p>;

    const body = quote.kind === "noRates" ? line("solar:info-circle-linear", "მიწოდების ფასი მაღაზიას ჯერ არ მიუთითებია.")
        : quote.kind === "noDelivery" ? line("solar:danger-triangle-linear", `ეს მაღაზია აქ არ აწვდის: ${zoneLabel}.`, "text-danger")
        : quote.kind === "pickZone" ? line("solar:delivery-linear", "მიწოდება — აირჩიეთ ადგილი", "text-text-secondary",
            quote.min === quote.max ? gel(quote.min) : `${gel(quote.min).replace(" ₾", "")}–${gel(quote.max)}`)
        : quote.kind === "free" ? line("solar:delivery-bold", quote.byThreshold && freeFrom !== null
            ? `მიწოდება უფასოა, რადგან ამ მაღაზიიდან ${gel(Number(freeFrom))}-ის ან მეტის პროდუქტს ყიდულობთ`
            : "მიწოდება უფასოა", "text-text-primary", "0 ₾")
        : line("solar:delivery-linear", "მიწოდება", "text-text-secondary", gel(quote.fee));

    const missing = quote.kind === "paid" ? quote.missing : quote.kind === "pickZone" && freeFrom !== null ? Number(freeFrom) - subtotal : null;
    return <div className="mt-3 space-y-2 rounded-2xl bg-surface px-4 py-3 ring-1 ring-black/[0.04] dark:ring-white/[0.06]">
        {body}
        {missing !== null && missing > 0 && freeFrom !== null && <div>
            <p className="text-xs font-medium text-text-primary">კიდევ {gel(missing)} ამ მაღაზიიდან და მიწოდება უფასოა</p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/10" aria-hidden="true">
                <div className="h-full rounded-full bg-[var(--shop-logo)] transition-[width] duration-500 motion-reduce:transition-none"
                    style={{ width: `${Math.min(100, Math.max(4, subtotal / Number(freeFrom) * 100))}%` }} />
            </div>
        </div>}
    </div>;
}
