import { Fragment, Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin/authorization";
import { loadShopHomeRows, loadShopHomeTop, type ShopHomeTopData } from "@/lib/marteoshop/home-data";
import { parseShopCategory } from "@/lib/marteoshop/storefront";
import { parseShopView } from "@/lib/marteoshop/nav";
import ShopInfoLine from "@/components/shop/ShopInfoLine";
import ShopHeroCarousel from "@/components/shop/ShopHeroCarousel";
import ShopHeroPlaceholder from "@/components/shop/ShopHeroPlaceholder";
import ShopDirectory from "@/components/shop/ShopDirectory";
import ShopCategoryChips from "@/components/shop/ShopCategoryChips";
import ShopProductsSkeleton from "@/components/shop/ShopProductsSkeleton";
import ShopHomeRows from "@/components/shop/home/ShopHomeRows";
import { ChipsSkeleton, chipGroups, currentNewYear, type ShopNewYear } from "@/components/shop/home/ShopHomeParts";
import StorefrontBrowser, { type StorefrontSearchParams } from "@/components/shop/StorefrontBrowser";

export const dynamic = "force-dynamic";

/**
 * marteoShop-ის მთავარი გვერდი. ის, რაც ბაზაზე არ არის დამოკიდებული (ჰედერი, ფუტერი, საახალწლო სლაიდი, კატეგორიების
 * სახელები, რიგების შესავალი ბარათები), მაშინვე ჩანს. ბაზის ნაწილები ცალ-ცალკე Suspense-შია და თითო თავისი მონაცემის
 * მოსვლისთანავე ივსება (ციფრები, ჰეროს სლაიდები, ქარდები); მანამდე მათ ადგილას ჩონჩხია.
 */
export default async function MarteoShopLandingPage({ searchParams }: { searchParams: Promise<StorefrontSearchParams> }) {
    // ჯერ მხოლოდ ადმინ პანელიდან იხსნება. layout უკვე ამოწმებს; აქ შემოწმება ბაზის ნაწილებშია (home-data.ts, Browse),
    // რომ გვერდმა გადასვლისას მაშინვე უპასუხოს და ჩონჩხი ეგრევე გამოჩნდეს.
    const params = await searchParams;
    // ?view=shops → ყველა მაღაზია ანბანით (პროდუქტების ბადის ნაცვლად).
    const shopsView = params.view === "shops";
    // სუფთა მთავარი (ძებნის / კატეგორიის / ფილტრის / გვერდის გარეშე) → რიგები; სხვა შემთხვევაში პროდუქტების ბადე.
    const plainHome = !shopsView && !(typeof params.q === "string" && params.q.trim()) && !parseShopCategory(params.category)
        && !parseShopView(params.view) && params.view !== "last" && !(typeof params.page === "string" && Number(params.page) > 1);
    const top = loadShopHomeTop(shopsView ? "shops" : plainHome ? "home" : "browse");
    const season = currentNewYear();

    // key: ფილტრის / ლოგოს დაჭერისას (იგივე გვერდი, სხვა ?-ის ნაწილი) ყველა ნაწილი ახალია — React ჩონჩხს მაშინვე
    // აჩვენებს, ნაცვლად იმისა, რომ ძველი გვერდი ახალ მონაცემებამდე დატოვოს (ასე დაჭერის შემდეგ ~2 წამი არაფერი იცვლებოდა).
    // ლაიმისფერი ზოლი ჯერ მხოლოდ მთავარ გვერდზეა (სხვა გვერდებზე მას თავისი შიგთავსი ექნება).
    return <Fragment key={JSON.stringify(params)}>
        <Suspense fallback={<ShopInfoLine />}><InfoLine top={top} /></Suspense>
        {/* ჰერო-კარუსელი: ლაიმისფერი ზოლის ქვემოთ, კატეგორიების მოძრავი ზოლის ზემოთ. */}
        <Suspense fallback={<ShopHeroPlaceholder newYear={season} />}><Hero top={top} newYear={season} /></Suspense>
        {shopsView
            ? <Suspense fallback={<DirectorySkeleton />}><Directory top={top} /></Suspense>
            : plainHome
            ? <>
                <Suspense fallback={<ChipsSkeleton />}><Chips top={top} /></Suspense>
                <main className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
                    <Suspense fallback={null}><EmptyStore top={top} /></Suspense>
                    <ShopHomeRows rows={loadShopHomeRows()} />
                </main>
            </>
            : <Suspense fallback={<><ChipsSkeleton /><ShopProductsSkeleton /></>}>
                <Browse searchParams={params} />
            </Suspense>}
    </Fragment>;
}

async function Browse({ searchParams }: { searchParams: StorefrontSearchParams }) {
    if (!await getAdminUser()) notFound();
    return <StorefrontBrowser basePath="/shop" searchParams={searchParams} allHeading="ყველა პროდუქტი" />;
}

async function InfoLine({ top }: { top: ShopHomeTopData }) {
    const totals = await top.totals;
    return <ShopInfoLine shops={totals.shops} products={totals.products} />;
}

async function Hero({ top, newYear }: { top: ShopHomeTopData; newYear: ShopNewYear }) {
    const [totals, hero] = await Promise.all([top.totals, top.hero]);
    return <ShopHeroCarousel shops={totals.shops} products={totals.products} sale={hero.sale} shopLogos={hero.shops} newYear={newYear} />;
}

async function Chips({ top }: { top: ShopHomeTopData }) {
    const { counts } = await top.chips!;
    return <ShopCategoryChips basePath="/shop" groups={chipGroups(counts)} />;
}

/** მაღაზიაში არცერთი პროდუქტი არ ჩანს — რიგების ნაცვლად (ისინი ცარიელია და იმალება) ეს წარწერა. */
async function EmptyStore({ top }: { top: ShopHomeTopData }) {
    if (!top.chips || (await top.chips).total > 0) return null;
    return <div className="mt-6 rounded-2xl border border-dashed border-border bg-surface px-6 py-14 text-center">
        <p className="font-medium">პროდუქტი ვერ მოიძებნა.</p>
        <p className="mt-1 text-sm text-text-secondary">სცადეთ სხვა კატეგორია ან სიტყვა.</p>
        <Link href="/shop?view=shops" className="mt-4 inline-flex h-10 items-center rounded-xl border border-border px-4 text-sm font-medium hover:border-accent">მაღაზიების ნახვა</Link>
    </div>;
}

async function Directory({ top }: { top: ShopHomeTopData }) {
    return <ShopDirectory shops={await top.directory ?? []} />;
}

/** მაღაზიების სიის ჩონჩხი (ShopDirectory-ის ფორმით): სათაური, ძებნა, ასოების ზოლი და სახელების სვეტები. */
function DirectorySkeleton() {
    const bone = "rounded-full bg-border/60";
    return <main className="mx-auto max-w-7xl animate-pulse px-4 pb-16 motion-reduce:animate-none sm:px-6" aria-busy="true">
        <p role="status" className="sr-only">იტვირთება…</p>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
            <div className={`h-8 w-48 ${bone}`} />
            <div className="h-11 w-full rounded-xl bg-border/60 sm:w-80" />
        </div>
        <div className="mt-5 flex gap-1.5 overflow-hidden">{Array.from({ length: 24 }, (_, index) => <div key={index} className={`h-8 w-8 shrink-0 ${bone}`} />)}</div>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 9 }, (_, index) => <div key={index} className="flex items-center gap-3">
                <div className="h-10 w-10 shrink-0 rounded-full bg-border/60" />
                <div className={`h-4 w-40 ${bone}`} />
            </div>)}
        </div>
    </main>;
}
