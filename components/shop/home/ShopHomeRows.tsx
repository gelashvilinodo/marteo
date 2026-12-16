/* eslint-disable @next/next/no-img-element */
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import type { ShopHomeRows as Rows, ShopHomeRowsData, ShopWindow } from "@/lib/marteoshop/home-data";
import { LOW_STOCK_MAX, type StorefrontCard as Card } from "@/lib/marteoshop/storefront";
import StorefrontCard from "@/components/shop/StorefrontCard";
import ShopRowScroller from "@/components/shop/home/ShopRowScroller";
import "./home-rows.css";

// ზოლის ქარდის სიგანე: ტელეფონზე ერთნახევარი (ბადის ქარდის ზომა — ფასი და ღილაკები ერთ ხაზზე ეტევა),
// დიდ ეკრანზე ოთხი ჩანს (შემდეგი ნაწილობრივ — ცხადია, რომ სქროლავს).
const cardWidth = "w-[56%] min-w-[188px] shrink-0 snap-start sm:w-[31%] lg:w-[calc((100%-3rem)/4)]";

/**
 * მთავარი გვერდის რიგები (მხოლოდ /shop, ძებნის / კატეგორიის / გვერდის გარეშე). თითო რიგი იწყება შესავალი ბარათით —
 * ის მთლიანად ბმულია ამ რიგის სრულ სიაზე და თავისი ანიმაცია აქვს. ქარდებსაც თავისი ფორმა აქვს:
 * ახალი — დროის ხაზი დღეებით; პოპულარული — დიდი რიგითი ციფრები; ბოლო ერთეულები — მარაგის ზოლი.
 * ჩატვირთვა: შესავალი ბარათები (სათაურები, ანიმაციები) მაშინვე ჩანს; ქარდების ადგილას ჩონჩხია და თითო რიგი
 * თავისი მონაცემის მოსვლისთანავე ივსება (Suspense). ცარიელი რიგი მთლიანად იმალება (data-row-empty).
 * rows-ის გარეშე (loading.tsx) — მხოლოდ შესავალი ბარათები და ჩონჩხები.
 */
export default function ShopHomeRows({ rows }: { rows?: ShopHomeRowsData }) {
    // gap (და არა space-y): დამალული რიგი დაშორებას არ ტოვებს.
    return <div className="mt-6 flex flex-col gap-10 sm:mt-8 sm:gap-14">
        <SaleRow data={rows?.sale} />
        <FreshRow data={rows?.fresh} />
        <PopularRow data={rows?.liked} />
        <ShopsRow data={rows?.shops} />
        <LastUnitsRow data={rows?.lowStock} />
        <AllRow data={rows?.all} />
    </div>;
}

const count = (n: number) => `${n} პროდუქტი`;

/** data-ს მოსვლამდე fallback, მერე children; data-ს გარეშე (loading.tsx) — მხოლოდ fallback. */
function Await({ data, fallback, children }: { data?: Promise<unknown>; fallback: ReactNode; children: ReactNode }) {
    return data ? <Suspense fallback={fallback}>{children}</Suspense> : fallback;
}

// რიგი, რომელიც ცარიელი აღმოჩნდა, მთლიანად ქრება (შესავალი ბარათიც).
const rowClass = "has-[[data-row-empty]]:hidden";
const EmptyRow = () => <li hidden data-row-empty="" />;

/** ჩონჩხის ბლოკი: იგივე ნაცრისფერი, რაც მაღაზიის სხვა ჩონჩხებს აქვს. */
const bone = "bg-border/60";
const pulse = "animate-pulse motion-reduce:animate-none";

/** ციფრის ადგილი შესავალ ბარათზე (ფერი ბარათის ტექსტისაა). */
const NumberBone = ({ className }: { className: string }) =>
    <span aria-hidden="true" className={`inline-block rounded-full bg-current opacity-20 align-middle ${pulse} ${className}`} />;

/** StorefrontCard-ის ფორმის ჩონჩხი: ფოტო კვადრატი, სახელი, ფასი და ორი მრგვალი ღილაკი. */
function CardBone() {
    return <div aria-hidden="true" className={`flex h-full flex-col rounded-[20px] bg-surface shadow-[0_12px_32px_-14px_rgba(15,28,46,0.22)] ring-1 ring-black/[0.04] dark:ring-white/[0.06] sm:rounded-[30px] sm:p-2.5 ${pulse}`}>
        <div className={`aspect-square w-full rounded-t-[19px] sm:rounded-[24px] ${bone}`} />
        <div className="flex flex-1 flex-col px-2.5 pb-2.5 pt-2 sm:pb-1 sm:pt-4">
            <div className={`h-4 w-4/5 rounded-full sm:h-5 ${bone}`} />
            <div className={`mt-3 hidden h-3.5 w-full rounded-full sm:block ${bone}`} />
            <div className="mt-auto flex items-center justify-between gap-1.5 pt-2.5 sm:pt-4">
                <div className={`h-8 w-16 rounded-full sm:h-11 sm:w-20 ${bone}`} />
                <div className="flex gap-1 sm:gap-2">
                    <div className={`h-8 w-8 rounded-full sm:h-11 sm:w-11 ${bone}`} />
                    <div className={`h-8 w-8 rounded-full sm:h-11 sm:w-11 ${bone}`} />
                </div>
            </div>
        </div>
    </div>;
}

/** რიგის ქარდების ჩონჩხი: იმდენი, რომ ზოლი ეკრანს გასცდეს (როგორც ნამდვილი რიგი). */
function RowBones({ item = cardWidth, children = <CardBone /> }: { item?: string; children?: ReactNode }) {
    return Array.from({ length: 5 }, (_, index) => <li key={index} aria-hidden="true" className={item}>{children}</li>);
}

/**
 * რიგის შესავალი ბარათი: ქარდის ზომისაა, მთლიანად დაჭერადი; ქვემოთ „ყველას ნახვა“ აბრა, ისარი მაუსის მიტანისას იწევა.
 * tone — ფონი და ტექსტის ფერი, cta — აბრის ფერები.
 */
function Cover({ href, id, tone, cta, label, children }: {
    href: string; id: string; tone: string; cta: string; label: string; children: ReactNode;
}) {
    return <li className={cardWidth}>
        <Link href={href} aria-labelledby={id}
            className={`group/cover relative flex h-full min-h-[250px] flex-col justify-between overflow-hidden rounded-[20px] p-4 shadow-[0_12px_32px_-14px_rgba(15,28,46,0.3)] outline-none transition duration-300 hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-[var(--shop-logo)]/60 motion-reduce:transition-none sm:min-h-[360px] sm:rounded-[30px] sm:p-6 ${tone}`}>
            {children}
            <span className={`mt-3 inline-flex h-9 w-fit items-center gap-1.5 rounded-full px-4 text-sm font-bold sm:mt-4 sm:h-11 sm:px-5 ${cta}`}>
                {label}
                <Icon icon="solar:arrow-right-linear" className="h-4 w-4 transition group-hover/cover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
            </span>
        </Link>
    </li>;
}

/* ───────── ფასდაკლება ───────── */

function SaleRow({ data }: { data?: Promise<Rows["sale"]> }) {
    return <section aria-labelledby="home-sale" className={rowClass}>
        <ShopRowScroller label="ფასდაკლებები">
            <Cover href="/shop?view=sale" id="home-sale" label="ყველას ნახვა"
                tone="bg-[var(--shop-logo)] text-[#0f1c2e]" cta="bg-[#0f1c2e] text-[var(--shop-logo)]">
                {/* შტამპი: წყვეტილი რგოლი ნელა ტრიალებს, პროცენტი დახრილია და უძრავი. */}
                <div className="relative flex h-24 w-24 items-center justify-center transition duration-500 group-hover/cover:rotate-6 sm:h-32 sm:w-32" aria-hidden="true">
                    <span className="absolute inset-0 rounded-full border-[2.5px] border-dashed border-[#0f1c2e] motion-safe:animate-[spin_24s_linear_infinite]" />
                    <span className="absolute inset-2 rounded-full border border-[#0f1c2e]/40" />
                    <span className="-rotate-12 text-center font-extrabold leading-none">
                        <span className="block text-2xl sm:text-4xl">
                            <Await data={data} fallback={<NumberBone className="h-6 w-14 sm:h-9 sm:w-20" />}><SaleMax data={data!} /></Await>
                        </span>
                        <span className="mt-1 block text-[10px] font-bold tracking-wider sm:text-xs">მდე</span>
                    </span>
                </div>
                <div className="mt-auto pt-4">
                    <h2 id="home-sale" className="text-xl font-extrabold leading-tight sm:text-3xl">ფასდაკლება</h2>
                    <p className="mt-1 text-xs font-semibold opacity-70 sm:text-sm">
                        <Await data={data} fallback={<NumberBone className="h-3 w-20" />}><Total data={data!} /></Await>
                    </p>
                </div>
            </Cover>
            <Await data={data} fallback={<RowBones />}><SaleItems data={data!} /></Await>
        </ShopRowScroller>
    </section>;
}

// რიგი უდიდესი ფასდაკლებით იწყება, ამიტომ პირველის პროცენტი = მაქსიმუმი.
async function SaleMax({ data }: { data: Promise<Rows["sale"]> }) {
    const { items } = await data;
    return `-${items[0]?.discount?.percent ?? 0}%`;
}

async function Total({ data }: { data: Promise<{ total: number }> }) {
    return count((await data).total);
}

async function SaleItems({ data }: { data: Promise<Rows["sale"]> }) {
    const { items } = await data;
    if (!items.length) return <EmptyRow />;
    return items.map(item => <li key={item.id} className={cardWidth}><StorefrontCard product={item} /></li>);
}

/* ───────── ახალი დამატებული: დროის ხაზი ───────── */

const MONTHS = ["იან", "თებ", "მარ", "აპრ", "მაი", "ივნ", "ივლ", "აგვ", "სექ", "ოქტ", "ნოე", "დეკ"];
const tbilisiDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tbilisi", year: "numeric", month: "2-digit", day: "2-digit" });

/** გამოქვეყნების დღე ადამიანურად (თბილისის დროით): დღეს, გუშინ, 3 დღის წინ, 12 დეკ. */
function dayLabel(iso: string, today: string) {
    const day = tbilisiDay.format(new Date(iso));
    const diff = Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000);
    if (diff <= 0) return { text: "დღეს", today: true };
    if (diff === 1) return { text: "გუშინ", today: false };
    if (diff < 7) return { text: `${diff} დღის წინ`, today: false };
    const [, month, date] = day.split("-").map(Number);
    return { text: `${date} ${MONTHS[month - 1]}.`, today: false };
}

// დროის ხაზის მონაკვეთი: ზოლის შუალედსაც ფარავს, რომ ხაზი უწყვეტი ჩანდეს.
const timelineLine = "absolute left-0 top-[7px] h-[2px] -right-2.5 bg-[#0f1c2e]/15 sm:-right-4 dark:bg-white/15";

function FreshRow({ data }: { data?: Promise<Card[]> }) {
    return <section aria-labelledby="home-new" className={rowClass}>
        <ShopRowScroller label="ახალი დამატებული">
            <Cover href="/shop?view=new" id="home-new" label="ყველა ახალი"
                tone="bg-surface text-text-primary ring-2 ring-inset ring-[var(--shop-logo)]" cta="bg-[var(--shop-logo)] text-[#0f1c2e]">
                {/* ყუთი ოდნავ ხტება, გარშემო ვარსკვლავები ციმციმებს. */}
                <div className="relative h-24 w-24 sm:h-32 sm:w-32" aria-hidden="true">
                    <span className="shop-pop absolute inset-3 flex items-center justify-center rounded-[22px] bg-[#0f1c2e] text-[var(--shop-logo)] sm:inset-4 sm:rounded-[28px]">
                        <Icon icon="solar:box-minimalistic-bold" className="h-10 w-10 sm:h-14 sm:w-14" />
                    </span>
                    <Icon icon="solar:star-bold" className="shop-twinkle absolute right-0 top-0 h-5 w-5 text-[var(--shop-logo)] sm:h-6 sm:w-6" />
                    <Icon icon="solar:star-bold" className="shop-twinkle absolute bottom-1 left-0 h-4 w-4 text-[var(--shop-logo)] [animation-delay:0.7s]" />
                    <Icon icon="solar:star-bold" className="shop-twinkle absolute -right-1 bottom-4 h-3 w-3 text-[#0f1c2e] [animation-delay:1.3s] dark:text-white" />
                </div>
                <div className="mt-auto pt-4">
                    <h2 id="home-new" className="text-xl font-extrabold leading-tight sm:text-3xl">ახალი<br />დამატებული</h2>
                    <p className="mt-1 text-xs font-semibold text-text-secondary sm:text-sm">ყოველდღე ახალი პროდუქტები</p>
                </div>
            </Cover>
            {/* ჩონჩხზეც დროის ხაზი ჩანს — ქარდები იმავე სიმაღლეზე დგება. */}
            <Await data={data} fallback={<RowBones item={`${cardWidth} flex flex-col`}>
                <div className="relative mb-2 h-8"><span className={timelineLine} /></div>
                <div className="flex-1"><CardBone /></div>
            </RowBones>}><FreshItems data={data!} /></Await>
        </ShopRowScroller>
    </section>;
}

async function FreshItems({ data }: { data: Promise<Card[]> }) {
    const items = await data;
    if (!items.length) return <EmptyRow />;
    const today = tbilisiDay.format(new Date());
    // დღის სახელი მხოლოდ ახალი დღის პირველ ქარდზე; დანარჩენებზე მარტო წერტილი.
    const labels = items.map(item => dayLabel(item.publishedAt, today));
    return items.map((item, index) => {
                const label = labels[index];
                const first = index === 0 || labels[index - 1].text !== label.text;
                return <li key={item.id} className={`${cardWidth} flex flex-col`}>
                    <div className="relative mb-2 flex h-8 items-start gap-2">
                        <span className={timelineLine} aria-hidden="true" />
                        <span aria-hidden="true" className={`relative mt-px shrink-0 rounded-full ${first ? "h-4 w-4" : "ml-1 mt-[3px] h-2.5 w-2.5"} ${label.today
                            ? "bg-[var(--shop-logo)] ring-2 ring-[#0f1c2e] motion-safe:animate-pulse"
                            : "bg-[#0f1c2e] dark:bg-white/70"}`} />
                        {first
                            ? <span className={`relative -mt-0.5 rounded-full px-2 py-0.5 text-xs font-bold ${label.today ? "bg-[#0f1c2e] text-[var(--shop-logo)]" : "bg-surface text-text-secondary"}`}>{label.text}</span>
                            : <span className="sr-only">{label.text}</span>}
                    </div>
                    <div className="flex-1"><StorefrontCard product={item} /></div>
                </li>;
            });
}

/* ───────── პოპულარული პროდუქტები: რიგითი ციფრები ───────── */

// ეკვალაიზერის სვეტები: სიმაღლე (%) და დაგვიანება — ერთად „ტრენდის“ შთაბეჭდილება.
const BARS = [{ h: 45, d: "0s" }, { h: 70, d: "0.25s" }, { h: 55, d: "0.5s" }, { h: 95, d: "0.15s" }, { h: 80, d: "0.4s" }];

const popularItem = "relative flex w-[66%] min-w-[224px] flex-col shrink-0 snap-start pl-9 sm:w-[37%] sm:pl-14 lg:w-[calc((100%-3rem)/4+3.5rem)]";

function PopularRow({ data }: { data?: Promise<Card[]> }) {
    return <section aria-labelledby="home-popular" className={rowClass}>
        <ShopRowScroller label="პოპულარული პროდუქტები">
            <Cover href="/shop?view=popular" id="home-popular" label="ყველას ნახვა"
                tone="bg-[#0f1c2e] text-white" cta="bg-[var(--shop-logo)] text-[#0f1c2e]">
                {/* სვეტები იზრდება, მათგან გულები ამოდის. */}
                <div className="relative h-24 w-32 sm:h-32 sm:w-40" aria-hidden="true">
                    <div className="absolute inset-x-0 bottom-0 flex h-16 items-end gap-1.5 sm:h-20 sm:gap-2">
                        {BARS.map((bar, index) => <span key={index}
                            className={`shop-eq-bar flex-1 rounded-t-md ${index === 3 ? "bg-[var(--shop-logo)]" : "bg-white/25"}`}
                            style={{ height: `${bar.h}%`, animationDelay: bar.d }} />)}
                    </div>
                    <Icon icon="solar:heart-bold" className="shop-heart-rise absolute bottom-12 left-[60%] h-5 w-5 text-[var(--shop-logo)] sm:bottom-16" />
                    <Icon icon="solar:heart-bold" className="shop-heart-rise absolute bottom-10 left-[20%] h-4 w-4 text-white/80 [animation-delay:0.9s] sm:bottom-14" />
                    <Icon icon="solar:heart-bold" className="shop-heart-rise absolute bottom-12 left-[85%] h-3.5 w-3.5 text-[var(--shop-logo)] [animation-delay:1.7s] sm:bottom-16" />
                </div>
                <div className="mt-auto pt-4">
                    <h2 id="home-popular" className="text-xl font-extrabold leading-tight sm:text-3xl"><span className="text-[var(--shop-logo)]">პოპულარული</span><br />პროდუქტები</h2>
                    <p className="mt-1 text-xs text-white/60 sm:text-sm">ყველაზე მეტჯერ შენახული</p>
                </div>
            </Cover>
            <Await data={data} fallback={<RowBones item={popularItem}><div className="relative flex-1"><CardBone /></div></RowBones>}>
                <PopularItems data={data!} />
            </Await>
        </ShopRowScroller>
    </section>;
}

async function PopularItems({ data }: { data: Promise<Card[]> }) {
    const items = await data;
    if (!items.length) return <EmptyRow />;
    return items.map((item, index) => <li key={item.id} className={popularItem}>
                {/* რიგითი ციფრი: მხოლოდ კონტური, ქარდის უკან ამოდის. */}
                <span aria-hidden="true" className="pointer-events-none absolute bottom-4 left-0 select-none text-[110px] font-black leading-none text-transparent [-webkit-text-stroke:2px_#0f1c2e] dark:[-webkit-text-stroke:2px_var(--shop-logo)] sm:bottom-6 sm:text-[170px]">
                    {index + 1}
                </span>
                <span className="sr-only">{index + 1}. </span>
                {/* ქარდი ზოლის მთელ სიმაღლეზეა, რომ გრძელი სახელის მქონე ქარდი სხვებზე მაღალი არ გამოჩნდეს. */}
                <div className="relative flex-1"><StorefrontCard product={item} /></div>
            </li>);
}

/* ───────── მაღაზიები ───────── */

function ShopsRow({ data }: { data?: Promise<ShopWindow[]> }) {
    return <section aria-labelledby="home-shops" className={rowClass}>
        <ShopRowScroller label="მაღაზიები">
            <Cover href="/shop?view=shops" id="home-shops" label="ყველა მაღაზია"
                tone="bg-surface text-text-primary ring-1 ring-inset ring-black/[0.06] dark:ring-white/[0.08]" cta="bg-[#0f1c2e] text-[var(--shop-logo)] dark:bg-[var(--shop-logo)] dark:text-[#0f1c2e]">
                {/* მაღაზიების ლოგოები ერთმანეთზე გადაფარებული, თითოეული თავისი რიტმით ირხევა. */}
                <div className="flex items-center pt-2" aria-hidden="true">
                    <Await data={data} fallback={Array.from({ length: 4 }, (_, index) => <span key={index}
                        className={`-ml-3 h-14 w-14 shrink-0 rounded-full ring-4 ring-surface first:ml-0 sm:h-[72px] sm:w-[72px] ${bone} ${pulse}`} />)}>
                        <ShopLogos data={data!} />
                    </Await>
                    <span className="-ml-3 flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--shop-logo)] text-[#0f1c2e] ring-4 ring-surface sm:h-[72px] sm:w-[72px]">
                        <Icon icon="solar:shop-2-bold" className="h-6 w-6 sm:h-8 sm:w-8" />
                    </span>
                </div>
                <div className="mt-auto pt-4">
                    <h2 id="home-shops" className="text-xl font-extrabold leading-tight sm:text-3xl">მაღაზიები</h2>
                    <p className="mt-1 text-xs font-semibold text-text-secondary sm:text-sm">აღმოაჩინეთ ახალი მაღაზიები</p>
                </div>
            </Cover>
            <Await data={data} fallback={<RowBones><ShopCardBone /></RowBones>}><ShopItems data={data!} /></Await>
        </ShopRowScroller>
    </section>;
}

async function ShopLogos({ data }: { data: Promise<ShopWindow[]> }) {
    const logos = (await data).slice(0, 4);
    return logos.map((shop, index) => <span key={shop.slug} style={{ animationDelay: `${index * 0.4}s` }}
                        className="shop-bob -ml-3 flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1 ring-4 ring-surface first:ml-0 sm:h-[72px] sm:w-[72px]">
                        {shop.logoUrl
                            ? <img src={shop.logoUrl} alt="" loading="lazy" className="h-full w-full object-contain" />
                            : <span className="text-xl font-black text-[#0f1c2e]">{shop.name.trim().slice(0, 1).toUpperCase()}</span>}
                    </span>);
}

async function ShopItems({ data }: { data: Promise<ShopWindow[]> }) {
    const shops = await data;
    if (!shops.length) return <EmptyRow />;
    return shops.map(shop => <li key={shop.slug} className={cardWidth}><ShopCard shop={shop} /></li>);
}

/** მაღაზიის ქარდის ჩონჩხი: ფონის ზოლი, ლოგო, სახელი, ფოტოების მარაო. */
function ShopCardBone() {
    return <div aria-hidden="true" className={`flex h-full flex-col overflow-hidden rounded-[20px] bg-surface shadow-[0_12px_32px_-14px_rgba(15,28,46,0.22)] ring-1 ring-black/[0.04] dark:ring-white/[0.06] sm:rounded-[30px] ${pulse}`}>
        <div className={`h-20 shrink-0 sm:h-28 ${bone}`} />
        <div className="relative -mt-7 px-3 sm:-mt-9 sm:px-5">
            <div className={`h-14 w-14 rounded-full ring-4 ring-surface sm:h-[72px] sm:w-[72px] ${bone}`} />
        </div>
        <div className="px-3 pt-2 sm:px-5">
            <div className={`h-4 w-3/4 rounded-full sm:h-5 ${bone}`} />
            <div className={`mt-2 h-3 w-1/2 rounded-full ${bone}`} />
        </div>
        <div className="mt-auto flex justify-center px-3 pb-4 pt-4 sm:pb-6 sm:pt-6">
            {Array.from({ length: 3 }, (_, index) => <div key={index} className={`-mx-1.5 aspect-square w-[34%] rounded-xl ring-2 ring-surface sm:rounded-2xl ${bone}`} />)}
        </div>
    </div>;
}

// პროდუქტების ფოტოები მაღაზიის ქარდზე: მარაოსავით გაშლილი; მაუსის მიტანისას უფრო იშლება.
const FAN = [
    "-rotate-[10deg] translate-x-3 group-hover:-translate-x-1 group-hover:-rotate-[14deg]",
    "z-[1] -translate-y-1 group-hover:-translate-y-3",
    "rotate-[10deg] -translate-x-3 group-hover:translate-x-1 group-hover:rotate-[14deg]",
];

function ShopCard({ shop }: { shop: ShopWindow }) {
    return <Link href={`/shop/${shop.slug}`}
        className="group flex h-full flex-col overflow-hidden rounded-[20px] bg-surface shadow-[0_12px_32px_-14px_rgba(15,28,46,0.22)] ring-1 ring-black/[0.04] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-14px_rgba(15,28,46,0.32)] motion-reduce:transition-none dark:ring-white/[0.06] sm:rounded-[30px]">
        <div className="relative h-20 shrink-0 bg-[#0f1c2e] sm:h-28">
            {shop.coverUrl
                ? <img src={shop.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                // ფონის გარეშე: მუქი ფონი ლაიმისფერი დახრილი ზოლებით.
                : <div aria-hidden="true" className="h-full w-full bg-[repeating-linear-gradient(135deg,transparent_0_14px,rgba(196,240,0,0.18)_14px_16px)]" />}
        </div>
        {/* ლოგო ფონის ზემოთ (relative z) — თორემ ფონის ფოტო ფარავს. */}
        <div className="relative z-[1] -mt-7 flex items-end gap-2 px-3 sm:-mt-9 sm:px-5">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1 ring-4 ring-surface sm:h-[72px] sm:w-[72px]">
                {shop.logoUrl
                    ? <img src={shop.logoUrl} alt="" loading="lazy" className="h-full w-full object-contain" />
                    : <span className="text-xl font-black text-[#0f1c2e]">{shop.name.trim().slice(0, 1).toUpperCase()}</span>}
            </span>
        </div>
        <div className="px-3 pt-2 sm:px-5">
            <h3 className="line-clamp-1 text-base font-bold group-hover:underline sm:text-lg">{shop.name}</h3>
            <p className="text-xs text-text-secondary sm:text-sm">{count(shop.products)}</p>
        </div>
        {shop.photos.length > 0 && <div className="mt-auto flex justify-center px-3 pb-4 pt-4 sm:pb-6 sm:pt-6" aria-hidden="true">
            {shop.photos.map((url, index) => <img key={url} src={url} alt="" loading="lazy"
                className={`-mx-1.5 aspect-square w-[34%] rounded-xl bg-white object-cover shadow-md ring-2 ring-white transition duration-300 motion-reduce:transition-none sm:rounded-2xl ${FAN[shop.photos.length === 1 ? 1 : index]}`} />)}
        </div>}
    </Link>;
}

/* ───────── ბოლო ერთეულები ───────── */

// ქვიშის საათის შუშა (ზედა და ქვედა ნაწილი ყელით); ქვიშა ამ ფორმითაა მოჭრილი.
const GLASS = "M14 10 H50 C50 32 38 40 33.5 48 C38 56 50 64 50 86 H14 C14 64 26 56 30.5 48 C26 40 14 32 14 10 Z";

/** ქვიშის საათი: ლაიმისფერი ქვიშა ზემოდან ქვემოთ ცვივა, მერე საათი ტრიალდება (ანიმაცია home-rows.css-შია). */
function Hourglass() {
    return <svg viewBox="0 0 64 96" className="shop-hourglass h-24 w-16 sm:h-32 sm:w-[86px]" aria-hidden="true">
        <defs><clipPath id="home-last-glass"><path d={GLASS} /></clipPath></defs>
        <g clipPath="url(#home-last-glass)">
            {/* ზედა და ქვედა ქვიშა ყელის (y=48) მიმართ სიმეტრიულია — შემობრუნების შემდეგ სავსე ქვედა ზუსტად ზედას ემთხვევა. */}
            <rect className="shop-sand-top" x="10" y="10" width="44" height="38" fill="var(--shop-logo)" />
            <rect className="shop-sand-bottom" x="10" y="48" width="44" height="38" fill="var(--shop-logo)" />
            <line className="shop-sand-stream" x1="32" y1="46" x2="32" y2="86" stroke="var(--shop-logo)" strokeWidth="2" strokeDasharray="3 3" strokeLinecap="round" />
        </g>
        <path d={GLASS} fill="none" stroke="white" strokeOpacity="0.85" strokeWidth="2.5" strokeLinejoin="round" />
        <rect x="8" y="4" width="48" height="7" rx="3.5" fill="white" />
        <rect x="8" y="85" width="48" height="7" rx="3.5" fill="white" />
    </svg>;
}

function LastUnitsRow({ data }: { data?: Promise<Card[]> }) {
    return <section aria-labelledby="home-last" className={rowClass}>
        <ShopRowScroller label="ბოლო ერთეულები">
            <Cover href="/shop?view=last" id="home-last" label="ყველას ნახვა"
                tone="bg-[#0f1c2e] text-white" cta="bg-[var(--shop-logo)] text-[#0f1c2e]">
                <Hourglass />
                <div className="mt-auto pt-4">
                    <h2 id="home-last" className="text-xl font-extrabold leading-tight sm:text-3xl">ბოლო<br /><span className="text-[var(--shop-logo)]">ერთეულები</span></h2>
                    <p className="mt-1 text-xs text-white/60 sm:text-sm">მოასწარით, სანამ ამოიწურება</p>
                </div>
            </Cover>
            <Await data={data} fallback={<RowBones item={`${cardWidth} flex flex-col`}>
                <div className="flex-1"><CardBone /></div>
                <div className={`mt-2.5 px-1 ${pulse}`}>
                    <div className={`h-3.5 w-24 rounded-full ${bone}`} />
                    <div className={`mt-1.5 h-1.5 rounded-full ${bone}`} />
                </div>
            </RowBones>}><LastUnitsItems data={data!} /></Await>
        </ShopRowScroller>
    </section>;
}

async function LastUnitsItems({ data }: { data: Promise<Card[]> }) {
    const items = await data;
    if (!items.length) return <EmptyRow />;
    return items.map(item => {
                const left = item.stockLeft;
                return <li key={item.id} className={`${cardWidth} flex flex-col`}>
                    <div className="flex-1"><StorefrontCard product={item} /></div>
                    <div className="mt-2.5 px-1">
                        <p className="text-xs font-bold sm:text-sm">დარჩა {left} ცალი</p>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/10" aria-hidden="true">
                            <div className={`h-full rounded-full ${left <= 1 ? "bg-orange-500" : "bg-amber-400"}`}
                                style={{ width: `${Math.max(8, Math.round(left / (LOW_STOCK_MAX + 1) * 100))}%` }} />
                        </div>
                    </div>
                </li>;
            });
}

/* ───────── ყველა პროდუქტი ───────── */

// ფილების ბადე: ფილები ტალღად ირთვება, ბოლო რიგი ქვემოდან „ემატება“ — უსასრულო სიის ნიშანი.
const TILES = Array.from({ length: 9 }, (_, index) => index);

function AllRow({ data }: { data?: Promise<Rows["all"]> }) {
    return <section aria-labelledby="home-all" className={rowClass}>
        <ShopRowScroller label="ყველა პროდუქტი">
            <Cover href="/shop/all" id="home-all" label="ყველას ნახვა"
                tone="bg-[var(--shop-logo)] text-[#0f1c2e]" cta="bg-[#0f1c2e] text-[var(--shop-logo)]">
                <div className="grid w-24 grid-cols-3 gap-1.5 sm:w-32 sm:gap-2" aria-hidden="true">
                    {TILES.map(index => <span key={index}
                        className={`shop-tile aspect-square rounded-md sm:rounded-lg ${index === 4 ? "bg-white" : "bg-[#0f1c2e]"}`}
                        style={{ animationDelay: `${(index % 3 + Math.floor(index / 3)) * 0.18}s` }} />)}
                </div>
                <div className="mt-auto pt-4">
                    <h2 id="home-all" className="text-xl font-extrabold leading-tight sm:text-3xl">ყველა<br />პროდუქტი</h2>
                    <p className="mt-1 text-xs font-semibold opacity-70 sm:text-sm">
                        <Await data={data} fallback={<NumberBone className="h-3 w-20" />}><Total data={data!} /></Await>
                    </p>
                </div>
            </Cover>
            <Await data={data} fallback={<RowBones />}><AllItems data={data!} /></Await>
        </ShopRowScroller>
    </section>;
}

async function AllItems({ data }: { data: Promise<Rows["all"]> }) {
    const { items } = await data;
    if (!items.length) return <EmptyRow />;
    return items.map(item => <li key={item.id} className={cardWidth}><StorefrontCard product={item} /></li>);
}
