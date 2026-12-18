import Link from "next/link";
import type { ReactNode } from "react";
import CookieSettingsButton from "@/components/consent/CookieSettingsButton";
import { Icon } from "@/components/shared/Icon";
import ShopFooterArt from "@/components/shop/ShopFooterArt";
import { MARTEO_CONTACTS } from "@/lib/marteo-contacts";
import { SHOP_CATEGORIES } from "@/lib/marteoshop/categories";
import { SHOP_NAV } from "@/lib/marteoshop/nav";

/**
 * შენახული ვარიანტი (2026-12-13), ახლა არ გამოიყენება — ჩასართავად app/shop/layout.tsx-ში ShopFooter-ის ნაცვლად ჩასვით.
 * სვეტებიანი marteoShop-ის ფუტერი.
 * ზემოთ: ლოგო, კონტაქტი, სოციალური ქსელები და ბმულების სვეტები; ქვემოთ: კოდით დახატული, ლაიმისფერი პროდუქტების ზოლი (ShopFooterArt).
 * ფერები ჰედერისაა (მუქი ლურჯი + ლაიმი) ორივე რეჟიმში.
 */
export default function ShopFooterColumns() {
    return <footer className="mt-20 bg-[var(--shop-header-bg)] text-[var(--shop-header-fg)]">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-12 px-5 pt-16 sm:gap-x-8 sm:px-8 md:grid-cols-3 lg:grid-cols-[1.35fr_1fr_1fr_1fr_1.3fr]">
            <div className="col-span-2 md:col-span-3 lg:col-span-1">
                <Link href="/shop" className="inline-flex items-center gap-2.5 text-3xl font-bold tracking-tight">
                    <Icon icon="solar:bag-4-linear" className="h-8 w-8 text-[var(--shop-logo)]" aria-hidden="true" />
                    <span>marteo<span className="text-[var(--shop-logo)]">Shop</span></span>
                </Link>
                <p className="mt-4 max-w-64 text-sm italic leading-relaxed text-white/75">
                    ქართული მაღაზიების პროდუქცია ერთ სივრცეში — პირდაპირ გამყიდველისგან.
                </p>
                <ul className="mt-6 space-y-3 text-sm text-white/85">
                    <ContactRow icon="solar:letter-linear" href={`mailto:${MARTEO_CONTACTS.email}`}>{MARTEO_CONTACTS.email}</ContactRow>
                    <ContactRow icon="solar:phone-linear" href={MARTEO_CONTACTS.phoneHref}>{MARTEO_CONTACTS.phone}</ContactRow>
                    <ContactRow icon="solar:map-point-linear">თბილისი, საქართველო</ContactRow>
                </ul>
                <ul className="mt-7 flex gap-5" aria-label="სოციალური ქსელები">
                    {SOCIALS.map(social => <li key={social.label}>
                        <a href={social.href} target="_blank" rel="noopener noreferrer" aria-label={social.label}
                            className="block transition hover:-translate-y-0.5 hover:text-[var(--shop-logo)] motion-reduce:transition-none">
                            <Icon icon={social.icon} className="h-5 w-5" aria-hidden="true" />
                        </a>
                    </li>)}
                </ul>
            </div>

            <LinkColumn title="მაღაზია" links={[
                ...SHOP_NAV.map(item => ({ label: item.label, href: `/shop?view=${item.view}` })),
                { label: "შენახულები", href: "/shop/saved" },
                { label: "კალათა", href: "/shop/cart" },
                { label: "ჩემი შეკვეთები", href: "/shop/orders" },
            ]} />
            <LinkColumn title="კატეგორიები" links={SHOP_CATEGORIES.slice(0, 6).map(category => ({
                label: category.label, href: `/shop?category=${encodeURIComponent(category.key)}`,
            }))} />
            <LinkColumn title="დახმარება" links={[
                { label: "მიწერა Messenger-ში", href: MARTEO_CONTACTS.messengerChat, external: true },
                { label: "მიწერა Instagram-ში", href: MARTEO_CONTACTS.instagramChat, external: true },
                { label: "მიწოდება და დაბრუნება", href: "/terms#delivery" },
                { label: "კონტაქტი", href: "/contact" },
            ]} />

            {/* სიახლეების გამოწერის ადგილას — გამყიდველებისთვის: ველის მსგავსი ბმული ისრით. */}
            <div className="col-span-2 md:col-span-3 lg:col-span-1">
                <ColumnTitle>გამყიდველებისთვის</ColumnTitle>
                <p className="max-w-72 text-sm italic leading-relaxed text-white/75">გაქვთ საკუთარი ბრენდი? განათავსეთ პროდუქცია marteoShop-ზე და გაყიდეთ მთელ საქართველოში.</p>
                <Link href="/register" className="group mt-5 flex h-12 max-w-80 items-stretch border border-white/40 transition hover:border-[var(--shop-logo)] motion-reduce:transition-none">
                    <span className="flex flex-1 items-center px-4 text-sm italic text-white/80">დაიწყეთ გაყიდვა</span>
                    <span className="flex w-12 items-center justify-center bg-[var(--shop-logo)] text-[var(--shop-on-primary)]">
                        <Icon icon="solar:arrow-right-linear" className="h-5 w-5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                    </span>
                </Link>
            </div>
        </div>

        <div className="mx-auto mt-14 flex max-w-7xl flex-col gap-3 px-5 text-xs italic text-white/70 sm:px-8 md:flex-row md:items-center md:justify-between">
            <p className="not-italic text-white/45">© {new Date().getFullYear()} marteoShop · {MARTEO_CONTACTS.legalName}</p>
            <nav aria-label="წესები" className="flex flex-wrap items-center gap-x-4 gap-y-2 md:[&>*+*]:border-l md:[&>*+*]:border-white/30 md:[&>*+*]:pl-4">
                <Link href="/privacy" className="transition hover:text-[var(--shop-logo)]">კონფიდენციალურობის პოლიტიკა</Link>
                <Link href="/terms" className="transition hover:text-[var(--shop-logo)]">წესები და პირობები</Link>
                <CookieSettingsButton className="inline-flex items-center gap-1.5 italic transition hover:text-[var(--shop-logo)]" />
            </nav>
        </div>

        <ShopFooterArt />
    </footer>;
}

const SOCIALS = [
    { label: "Facebook", icon: "ri:facebook-circle-fill", href: MARTEO_CONTACTS.facebook },
    { label: "Instagram", icon: "ri:instagram-line", href: MARTEO_CONTACTS.instagram },
    { label: "TikTok", icon: "ri:tiktok-fill", href: MARTEO_CONTACTS.tiktok },
];

// სათაური პატარა ლაიმისფერი ხაზით ქვემოთ.
function ColumnTitle({ children }: { children: ReactNode }) {
    return <h2 className="mb-6 text-sm font-semibold uppercase tracking-[0.14em] after:mt-3 after:block after:h-px after:w-8 after:bg-[var(--shop-logo)]">{children}</h2>;
}

function LinkColumn({ title, links }: { title: string; links: { label: string; href: string; external?: boolean }[] }) {
    return <nav aria-label={title}>
        <ColumnTitle>{title}</ColumnTitle>
        <ul className="space-y-3 text-sm text-white/85">
            {links.map(link => <li key={link.href}>
                <Link href={link.href} {...(link.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="transition hover:text-[var(--shop-logo)] motion-reduce:transition-none">{link.label}</Link>
            </li>)}
        </ul>
    </nav>;
}

function ContactRow({ icon, href, children }: { icon: string; href?: string; children: ReactNode }) {
    const content = <><Icon icon={icon} className="h-[18px] w-[18px] shrink-0 text-[var(--shop-logo)]" aria-hidden="true" />{children}</>;
    return <li>
        {href
            ? <a href={href} className="inline-flex items-center gap-3 break-all transition hover:text-[var(--shop-logo)]">{content}</a>
            : <span className="inline-flex items-center gap-3">{content}</span>}
    </li>;
}
