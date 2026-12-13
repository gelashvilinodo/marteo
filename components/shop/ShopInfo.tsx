import type { ReactNode } from "react";
import { Icon } from "@iconify/react";
import type { ShopPublicInfo } from "@/lib/marteoshop/shop-info";
import ShopDescription from "@/components/shop/ShopDescription";

const SOCIAL_ICONS: Record<ShopPublicInfo["socials"][number]["key"], string> = {
    instagram: "mdi:instagram",
    facebook: "mdi:facebook",
    tiktok: "ic:baseline-tiktok",
};

export const SHOP_INFO_ID = "shop-info";

const place = (info: ShopPublicInfo) => [info.city, info.address].filter(Boolean).join(", ");

function Socials({ socials }: { socials: ShopPublicInfo["socials"] }) {
    return <>
        {socials.map(social => <a key={social.key} href={social.href} target="_blank" rel="noopener noreferrer nofollow"
            aria-label={social.label} title={social.label}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-text-primary transition hover:border-text-primary active:scale-95 motion-reduce:transition-none">
            <Icon icon={SOCIAL_ICONS[social.key]} aria-hidden className="h-5 w-5" />
        </a>)}
    </>;
}

/** ქავერზე (ან ქავერის გარეშე სახელის გვერდით): ლაიმისფერი — ნებისმიერი ფერის ფოტოზე კარგად ჩანს. */
const lime = "bg-primary text-[var(--shop-on-primary)] shadow-lg shadow-black/25 ring-1 ring-black/10";

/** ქალაქი ლაიმისფერ ფონზე; ტელეფონზე პატარა, გრძელი სახელი იჭრება. */
export function ShopLocationBadge({ city }: { city: string }) {
    return <span title={city} className={`inline-flex h-10 max-w-[42vw] items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold sm:h-11 sm:max-w-xs sm:px-4 sm:text-base ${lime}`}>
        <Icon icon="solar:map-point-bold" aria-hidden className="h-5 w-5 shrink-0" />
        <span className="truncate">{city}</span>
    </span>;
}

/** სოციალური ქსელების მრგვალი ლაიმისფერი ღილაკები. */
export function ShopSocialButtons({ socials }: { socials: ShopPublicInfo["socials"] }) {
    if (!socials.length) return null;
    return <nav aria-label="სოციალური ქსელები" className="flex items-center gap-3 sm:gap-2.5">
        {socials.map(social => <a key={social.key} href={social.href} target="_blank" rel="noopener noreferrer nofollow"
            aria-label={social.label} title={social.label}
            className={`flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-primary-hover active:scale-95 motion-reduce:transition-none sm:h-11 sm:w-11 ${lime}`}>
            <Icon icon={SOCIAL_ICONS[social.key]} aria-hidden className="h-5 w-5 sm:h-6 sm:w-6" />
        </a>)}
    </nav>;
}

function Row({ icon, label, children }: { icon: string; label: string; children: ReactNode }) {
    return <div className="flex gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-text-primary">
            <Icon icon={icon} aria-hidden className="h-5 w-5" />
        </span>
        <div className="min-w-0">
            <dt className="text-xs text-text-secondary">{label}</dt>
            <dd className="break-words font-medium text-text-primary">{children}</dd>
        </div>
    </div>;
}

const link = "underline-offset-4 hover:underline";

/**
 * მაღაზიის გვერდის ბოლოში, პროდუქტების შემდეგ: „მაღაზიის შესახებ“ — კონტაქტი, მისამართი, საიტი, სოციალური ქსელები,
 * მიწოდების / დაბრუნების პირობები და გამყიდველი (იურიდიული პირი). ცარიელი ველები არ ჩანს.
 */
export function ShopInfoSection({ name, info }: { name: string; info: ShopPublicInfo }) {
    const address = place(info);
    const contacts = Boolean(info.phone || info.email || address || info.website);
    return <section id={SHOP_INFO_ID} aria-labelledby="shop-info-title" className="mx-auto max-w-7xl scroll-mt-4 px-4 pb-12 pt-4 sm:px-6">
        <div className="rounded-3xl border border-border bg-surface p-5 sm:p-8">
            <h2 id="shop-info-title" className="text-xl font-bold sm:text-2xl">მაღაზიის შესახებ</h2>
            <p className="mt-1 text-sm text-text-secondary">{name}</p>

            <div className="mt-6 grid gap-8 lg:grid-cols-2">
                <div className="space-y-6">
                    {info.about && <div>
                        <h3 className="mb-2 font-semibold">აღწერა</h3>
                        <ShopDescription text={info.about} />
                    </div>}
                    {info.policy && <div>
                        <h3 className="mb-2 font-semibold">მიწოდების და დაბრუნების პირობები</h3>
                        <ShopDescription text={info.policy} />
                    </div>}
                    {info.seller && <div>
                        <h3 className="mb-2 font-semibold">გამყიდველი</h3>
                        <p className="text-text-secondary">
                            <span className="font-medium text-text-primary">{info.seller.form ? `${info.seller.form} ` : ""}{info.seller.name}</span>
                            {info.seller.code && <><br />საიდენტიფიკაციო კოდი: {info.seller.code}</>}
                            {info.seller.address && <><br />იურიდიული მისამართი: {info.seller.address}</>}
                        </p>
                    </div>}
                </div>

                {(contacts || info.socials.length > 0) && <div>
                    <h3 className="mb-3 font-semibold">კონტაქტი</h3>
                    {contacts && <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                        {info.phone && <Row icon="solar:phone-linear" label="ტელეფონი">
                            <a href={`tel:${info.phone.replace(/[^\d+]/g, "")}`} className={link}>{info.phone}</a>
                        </Row>}
                        {info.email && <Row icon="solar:letter-linear" label="ელფოსტა">
                            <a href={`mailto:${info.email}`} className={link}>{info.email}</a>
                        </Row>}
                        {address && <Row icon="solar:map-point-linear" label="მისამართი">{address}</Row>}
                        {info.website && <Row icon="solar:global-linear" label="ვებგვერდი">
                            <a href={info.website.href} target="_blank" rel="noopener noreferrer nofollow" className={link}>{info.website.label}</a>
                        </Row>}
                    </dl>}
                    {info.socials.length > 0 && <div className={`flex flex-wrap gap-2 ${contacts ? "mt-5" : ""}`}><Socials socials={info.socials} /></div>}
                </div>}
            </div>
        </div>
    </section>;
}
