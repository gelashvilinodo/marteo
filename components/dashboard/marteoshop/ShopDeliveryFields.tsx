"use client";

import { useState } from "react";
import { Icon } from "@iconify/react";
import ShopFormCard from "@/components/dashboard/marteoshop/ShopFormCard";
import { SHOP_DELIVERY_ZONES, type ShopDelivery, type ShopDeliveryErrors, type ShopDeliveryZone } from "@/lib/marteoshop/delivery";

const input = "h-11 w-full min-w-0 rounded-xl border bg-background pl-3 pr-8 text-[16px] text-text-primary outline-none placeholder:text-text-secondary focus:border-accent lg:h-10 lg:text-sm";

/**
 * „მიწოდება“ პროფილის ფორმაში: ფასი თითო ადგილზე (ცარიელი — იქ არ აწვდით, 0 — უფასოა) და „უფასო მიწოდება X ₾-დან“.
 * „ყველას ერთი ფასი“ ერთ ფასს ყველა ადგილს უწერს, მერე ცალკეულის შეცვლა შეიძლება. ინახება პროფილთან ერთად.
 */
export default function ShopDeliveryFields({ delivery, errors, onChange }: {
    delivery: ShopDelivery; errors: ShopDeliveryErrors; onChange: (next: ShopDelivery, field: ShopDeliveryZone | "freeFrom" | "all") => void;
}) {
    const [all, setAll] = useState("");
    const setRate = (zone: ShopDeliveryZone, value: string) => onChange({ ...delivery, rates: { ...delivery.rates, [zone]: value } }, zone);
    const fillAll = () => {
        if (!all.trim()) return;
        onChange({ ...delivery, rates: Object.fromEntries(SHOP_DELIVERY_ZONES.map(zone => [zone.value, all.trim()])) as ShopDelivery["rates"] }, "all");
    };

    const price = (id: string, value: string, label: string, error: string | undefined, set: (value: string) => void, placeholder: string) => <div>
        <label htmlFor={id} className="text-sm font-medium text-text-primary">{label}</label>
        <div className="relative mt-1.5">
            <input id={id} type="text" inputMode="decimal" value={value} maxLength={9} placeholder={placeholder}
                onChange={event => set(event.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined}
                className={`${input} ${error ? "border-danger" : "border-border"}`} />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-text-secondary" aria-hidden="true">₾</span>
        </div>
        {error && <p id={`${id}-error`} className="mt-1 text-xs text-danger">{error}</p>}
    </div>;

    return <ShopFormCard id="delivery" icon="solar:delivery-bold-duotone" title="მიწოდება"
        text="რა ღირს თქვენი კურიერი სხვადასხვა ადგილას. მყიდველი ამ ფასს კალათაში დაინახავს, თითო შეკვეთაზე ერთხელ.">
        <div className="space-y-5">
            <div className="flex flex-wrap items-end gap-2 rounded-xl bg-background p-3">
                <div className="w-40">
                    <label htmlFor="shop-delivery-all" className="text-sm font-medium text-text-primary">ყველას ერთი ფასი</label>
                    <div className="relative mt-1.5">
                        <input id="shop-delivery-all" type="text" inputMode="decimal" value={all} maxLength={9} placeholder="5"
                            onChange={event => setAll(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); fillAll(); } }}
                            className={`${input} border-border bg-surface`} />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-text-secondary" aria-hidden="true">₾</span>
                    </div>
                </div>
                <button type="button" onClick={fillAll} disabled={!all.trim()}
                    className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-border bg-surface px-4 text-sm font-medium text-text-primary hover:border-accent disabled:opacity-50 lg:h-10">
                    <Icon icon="solar:copy-linear" className="h-4 w-4" aria-hidden="true" />ყველა ადგილზე ჩაწერა
                </button>
            </div>

            <fieldset>
                <legend className="text-sm text-text-secondary">ცარიელი ველი — იქ არ აწვდით. 0 — იქ მიწოდება ყოველთვის უფასოა.</legend>
                <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
                    {SHOP_DELIVERY_ZONES.map(zone => <div key={zone.value}>
                        {price(`shop-delivery-${zone.value}`, delivery.rates[zone.value], zone.value === "REGION" ? "რეგიონი (სხვა ადგილები)" : zone.label,
                            errors[zone.value], value => setRate(zone.value, value), "არ ვაწვდით")}
                    </div>)}
                </div>
            </fieldset>

            <div className="border-t border-border pt-4 sm:max-w-xs">
                {price("shop-delivery-free", delivery.freeFrom, "უფასო მიწოდება ამ თანხიდან", errors.freeFrom,
                    value => onChange({ ...delivery, freeFrom: value }, "freeFrom"), "არ არის")}
                <p className="mt-1 text-xs text-text-secondary">თუ მყიდველი თქვენგან ამ თანხაზე მეტს ყიდულობს, მიწოდებას არ იხდის. ცარიელი — ასეთი წესი არ გაქვთ.</p>
            </div>
        </div>
    </ShopFormCard>;
}
