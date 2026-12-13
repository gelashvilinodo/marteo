import Link from "next/link";
import { notFound } from "next/navigation";
import { SHOP_CATEGORIES } from "@/lib/marteoshop/categories";
import { loadShopPage } from "@/lib/marteoshop/shop-page";
import ShopCoverBanner from "@/components/shop/ShopCoverBanner";
import ShopPageInfoLine from "@/components/shop/ShopPageInfoLine";
import ShopCategoryChips from "@/components/shop/ShopCategoryChips";
import { ShopInfoSection, ShopLocationBadge, ShopSocialButtons } from "@/components/shop/ShopInfo";
import { hasShopInfo } from "@/lib/marteoshop/shop-info";

/**
 * მაღაზიის გვერდის მუდმივი ნაწილი (app/shop/[slug]/layout.tsx): ლაიმისფერი ზოლის შიგთავსი, ქავერი ლოგოთი და სახელით,
 * კატეგორიები. კატეგორიის / გვერდის / ძებნის შეცვლისას თავიდან არ იტვირთება — მხოლოდ პროდუქტები.
 */
export default async function ShopShell({ slug }: { slug: string }) {
    const loaded = await loadShopPage(slug);
    if (!loaded) notFound();
    const { shop, overview, info } = loaded;
    const home = `/shop/${shop.slug}`;
    // მხოლოდ ამ მაღაზიის კატეგორიები; რიცხვები ძებნისგან დამოუკიდებელია.
    const groups = SHOP_CATEGORIES.filter(item => overview.groups[item.key])
        .map(item => ({ key: item.key, label: item.label, count: overview.groups[item.key] }));

    // ლოკაცია და სოციალური ქსელები ქავერის ზედა კუთხეებშია; ქავერის გარეშე — სახელის ქვეშ.
    const location = info.city ? <ShopLocationBadge city={info.city} /> : null;
    const socials = info.socials.length ? <ShopSocialButtons socials={info.socials} /> : null;

    return <>
        <ShopPageInfoLine categories={groups.length} products={overview.products} discounts={overview.discounts} joinedYear={overview.joinedYear} />
        {shop.coverUrl
            // ქავერი მთელი სიგანით, ლაიმისფერ ზოლს ეკვრის; ლოგო და სახელი მასზე ზის და მაღაზიის მთავარ გვერდზე აბრუნებს.
            ? <section aria-labelledby="shop-hero">
                <ShopCoverBanner name={shop.name} logoUrl={shop.logoUrl} coverUrl={shop.coverUrl} subtitle="მაღაზია" headingId="shop-hero" bleed href={home}
                    topLeft={location} topRight={socials} />
            </section>
            : <section aria-labelledby="shop-hero" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
                <Link href={home} className="inline-flex max-w-full items-center gap-4 rounded-2xl">
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-surface sm:h-20 sm:w-20">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {shop.logoUrl ? <img src={shop.logoUrl} alt="" className="h-full w-full object-contain" />
                            : <span aria-hidden="true" className="text-2xl font-bold text-accent">{Array.from(shop.name)[0]}</span>}
                    </span>
                    <div className="min-w-0">
                        <h1 id="shop-hero" className="break-words text-2xl font-bold sm:text-3xl">{shop.name}</h1>
                        <p className="mt-1 text-text-secondary">მაღაზია</p>
                    </div>
                </Link>
                {(location || socials) && <div className="mt-4 flex flex-wrap items-center gap-2">{location}{socials}</div>}
            </section>}
        <ShopCategoryChips basePath={home} groups={groups} still={groups.length <= 5} />
    </>;
}

/** მაღაზიის გვერდის ბოლო (layout-ში, პროდუქტების შემდეგ): „მაღაზიის შესახებ“. ცარიელ პროფილზე არაფერი ჩანს. */
export async function ShopShellInfo({ slug }: { slug: string }) {
    const loaded = await loadShopPage(slug);
    if (!loaded || !hasShopInfo(loaded.info)) return null;
    return <ShopInfoSection name={loaded.shop.name} info={loaded.info} />;
}

const block = "bg-border/60";

/** პირველი გახსნისას: ქავერის, ლოგოს და კატეგორიების ადგილი (მხოლოდ ნაცრისფერი ბლოკები). */
export function ShopShellSkeleton() {
    return <div aria-hidden="true" className="animate-pulse motion-reduce:animate-none">
        <div className={`relative aspect-[2/1] max-h-[440px] w-full sm:aspect-[3/1] lg:aspect-[4/1] ${block}`}>
            <div className="absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-4 pb-3 sm:px-6 sm:pb-5">
                <div className="flex w-56 items-center gap-3 rounded-2xl bg-surface/80 p-2">
                    <div className={`h-10 w-10 shrink-0 rounded-xl sm:h-14 sm:w-14 ${block}`} />
                    <div className="flex-1 space-y-2"><div className={`h-4 w-3/4 rounded ${block}`} /><div className={`h-3 w-1/2 rounded ${block}`} /></div>
                </div>
            </div>
        </div>
        <div className="mx-auto flex max-w-7xl gap-2 overflow-hidden px-4 pt-4 sm:px-6">
            {Array.from({ length: 8 }, (_, index) => <div key={index} className={`h-10 w-28 shrink-0 rounded-full ${block}`} />)}
        </div>
    </div>;
}
