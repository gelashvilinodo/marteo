import Link from "next/link";
import { Icon } from "@iconify/react";

/** marteoShop-ის ზედა ზოლი: ლოგო და ძებნა. მაღაზიის გვერდზე ძებნა მხოლოდ ამ მაღაზიაში ეძებს (action), კატეგორია რჩება. */
export default function ShopHeader({ action = "/shop", q = "", category = "", placeholder = "მოძებნეთ პროდუქტი ან მაღაზია" }: {
    action?: string; q?: string; category?: string; placeholder?: string;
}) {
    return <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
            <Link href="/shop" className="text-xl font-bold tracking-tight">marteo<span className="text-accent">Shop</span></Link>
            <form action={action} role="search" className="relative order-last w-full sm:order-none sm:ml-auto sm:w-96">
                {category && <input type="hidden" name="category" value={category} />}
                <label htmlFor="shop-search" className="sr-only">პროდუქტის ძებნა</label>
                <Icon icon="solar:magnifer-linear" className="pointer-events-none absolute left-3 top-3 h-5 w-5 text-text-secondary" aria-hidden="true" />
                <input id="shop-search" type="search" name="q" defaultValue={q} placeholder={placeholder}
                    className="h-11 w-full rounded-xl border border-border bg-background pl-10 pr-3 text-[16px] outline-none focus:border-accent sm:text-sm" />
            </form>
        </div>
    </header>;
}
