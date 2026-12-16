import type { ReactNode } from "react";
import { Icon } from "@iconify/react";
import ShopLine from "@/components/shop/ShopLine";
import "./shop-info-line.css";

const number = new Intl.NumberFormat("en-US");

/**
 * ლაიმისფერი წვრილი ზოლი ჰედერის ქვემოთ (ჯერ მხოლოდ მთავარ გვერდზე). დესკტოპზე: მარცხნივ მაღაზიები და პროდუქტები,
 * მარჯვნივ მიწოდება. ტელეფონზე ერთად არ ეტევა, ამიტომ დაუსრულებლად მოძრაობს მარცხნივ (ორი ასლი, -50%).
 * ზოლი სქროლისას ჰედერთან რჩება (sticky #shop-scroll-ის შიგნით).
 */
// shops / products = null — ციფრები ჯერ ბაზიდან მოდის: მათ ადგილას მოციმციმე ზოლაკია, დანარჩენი ტექსტი უკვე ჩანს.
export default function ShopInfoLine({ shops = null, products = null }: { shops?: number | null; products?: number | null }) {
    const stats = <>
        <Item icon="solar:shop-2-linear"><Count value={shops} /> მაღაზია</Item>
        <span aria-hidden="true" className="opacity-50">·</span>
        <Item icon="solar:box-linear"><Count value={products} /> პროდუქტი</Item>
    </>;
    const delivery = <Item icon="solar:delivery-linear">მიწოდება მთელი საქართველოს მასშტაბით</Item>;

    return <ShopLine>
        {/* დესკტოპი */}
        <div className="mx-auto hidden h-8 max-w-7xl items-center justify-between px-4 sm:px-6 md:flex">
            <p className="flex items-center gap-3">{stats}</p>
            <p>{delivery}</p>
        </div>

        {/* ტელეფონი: დაუსრულებელი მოძრავი ზოლი; მეორე ასლი მხოლოდ ვიზუალისთვისაა. */}
        <div className="shop-marquee h-8 overflow-hidden md:hidden">
            <div className="shop-marquee-track flex h-full w-max">
                {[0, 1].map(copy => <p key={copy} aria-hidden={copy === 1 || undefined}
                    className="flex min-w-[100vw] shrink-0 items-center justify-around gap-6 pr-6">
                    {stats}
                    <span aria-hidden="true" className="opacity-50">·</span>
                    {delivery}
                </p>)}
            </div>
        </div>
    </ShopLine>;
}

function Item({ icon, children }: { icon: string; children: ReactNode }) {
    return <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <Icon icon={icon} className="h-4 w-4 shrink-0" aria-hidden="true" />{children}
    </span>;
}

function Count({ value }: { value: number | null }) {
    if (value !== null) return number.format(value);
    return <span aria-hidden="true" className="inline-block h-3 w-5 animate-pulse rounded-full bg-current opacity-25 motion-reduce:animate-none" />;
}
