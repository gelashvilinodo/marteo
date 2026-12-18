import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@iconify/react";
import { getAdminUser } from "@/lib/admin/authorization";
import { createPgReader } from "@/lib/database/pg-reader";
import { getShopCustomer } from "@/lib/marteoshop/customer-auth";
import { getShopOrderList, shopPurchaseState, type ShopOrderListEntry } from "@/lib/marteoshop/purchase";
import { money } from "@/lib/marteoshop/money";
import ShopEmptyState from "@/components/shop/ShopEmptyState";
import ShopOrderAutoRefresh from "@/components/shop/ShopOrderAutoRefresh";

export const dynamic = "force-dynamic";

const card = "rounded-[24px] bg-surface shadow-[0_10px_28px_-16px_rgba(15,28,46,0.25)] ring-1 ring-black/[0.04] dark:ring-white/[0.06]";

// ყიდვის საერთო მდგომარეობა მყიდველისთვის (იგივე წარწერები, რაც შეკვეთის გვერდზე).
const STATES = {
    waiting: { label: "მუშავდება", icon: "solar:clock-circle-linear", tone: "bg-warning/10 text-warning" },
    confirmed: { label: "დადასტურდა", icon: "solar:check-circle-linear", tone: "bg-success/10 text-success" },
    canceled: { label: "გაუქმდა", icon: "solar:close-circle-linear", tone: "bg-danger/10 text-danger" },
} as const;

const TIME_ZONE = "Asia/Tbilisi";
// დღის გასაღები (YYYY-MM-DD) თბილისის დროით: შეკვეთები დღეების მიხედვით ჯგუფდება.
const dayKey = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: TIME_ZONE });
const dayFormat = new Intl.DateTimeFormat("ka-GE", { day: "numeric", month: "long", timeZone: TIME_ZONE });
const dayYearFormat = new Intl.DateTimeFormat("ka-GE", { day: "numeric", month: "long", year: "numeric", timeZone: TIME_ZONE });
const timeFormat = new Intl.DateTimeFormat("ka-GE", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: TIME_ZONE });

/** ყიდვები დღეების მიხედვით (სია უკვე ახალი → ძველი): „დღეს“, „გუშინ“, შემდეგ თარიღი; სხვა წელს — წლითაც. */
function groupByDay(orders: ShopOrderListEntry[]) {
    const now = new Date();
    const today = dayKey.format(now);
    const yesterday = dayKey.format(new Date(now.getTime() - 86_400_000));
    const groups: Array<{ key: string; label: string; orders: ShopOrderListEntry[] }> = [];
    for (const order of orders) {
        const date = new Date(order.createdAt);
        const key = dayKey.format(date);
        let group = groups.at(-1);
        if (group?.key !== key) {
            const label = key === today ? "დღეს" : key === yesterday ? "გუშინ"
                : key.slice(0, 4) === today.slice(0, 4) ? dayFormat.format(date) : dayYearFormat.format(date);
            group = { key, label, orders: [] };
            groups.push(group);
        }
        group.orders.push(order);
    }
    return groups;
}

/** „ჩემი შეკვეთები“: მყიდველის ყიდვები დღეების მიხედვით, ახალი — პირველი. ქარდზე დაჭერით იხსნება ყიდვის გვერდი. */
export default async function ShopOrdersPage() {
    if (!await getAdminUser()) notFound();
    const customer = await getShopCustomer();

    if (!customer) return <main className="mx-auto max-w-2xl px-4 pb-16 pt-8 sm:px-6">
        <h1 className="mb-6 text-2xl font-bold sm:text-3xl">ჩემი შეკვეთები</h1>
        <ShopEmptyState icon="solar:bag-check-bold" title="შედით ანგარიშზე" text="შეკვეთების სანახავად შედით ანგარიშზე." login="orders" />
    </main>;

    const reader = createPgReader();
    const orders = await getShopOrderList(reader, customer.id).finally(() => reader.$disconnect());
    const anyWaiting = orders.some(order => shopPurchaseState(order.shops) === "waiting");
    // ჯამში გაუქმებული ყიდვები არ ითვლება.
    const spent = orders.filter(order => shopPurchaseState(order.shops) !== "canceled").reduce((sum, order) => sum + Number(order.total), 0);

    return <main className="mx-auto max-w-2xl px-4 pb-16 pt-8 sm:px-6">
        {anyWaiting && <ShopOrderAutoRefresh />}
        <h1 className="text-2xl font-bold sm:text-3xl">ჩემი შეკვეთები</h1>
        {orders.length > 0 && <p className="mt-1 text-sm text-text-secondary">სულ {orders.length} შეკვეთა · {money(String(spent))}</p>}

        {!orders.length ? <div className="mt-6"><ShopEmptyState icon="solar:bag-check-bold" title="შეკვეთები ჯერ არ გაქვთ" text="ყიდვის შემდეგ შეკვეთები აქ გამოჩნდება." /></div>
            : <div className="mt-6 space-y-8">
                {groupByDay(orders).map(group => <section key={group.key} aria-labelledby={`day-${group.key}`}>
                    <h2 id={`day-${group.key}`} className="mb-3 flex items-center gap-2 text-sm font-semibold text-text-secondary">
                        <Icon icon="solar:calendar-linear" className="h-4 w-4" aria-hidden="true" />{group.label}
                    </h2>
                    <ul className="space-y-4">
                        {group.orders.map(order => <li key={order.id}><OrderCard order={order} /></li>)}
                    </ul>
                </section>)}
            </div>}
    </main>;
}

/** ერთი ყიდვა: სტატუსი და საათი, პროდუქტები ფოტოებით (4-მდე, მეტზე „+N“), ქვემოთ მაღაზიები და ჯამი. */
function OrderCard({ order }: { order: ShopOrderListEntry }) {
    const state = STATES[shopPurchaseState(order.shops)];
    const extra = order.items.length > 4 ? order.items.length - 3 : 0;
    const shown = extra ? order.items.slice(0, 3) : order.items;
    const shops = order.shops.length === 1 ? order.shops[0].name : `${order.shops.length} მაღაზია`;

    return <Link href={`/shop/buy/done/${order.id}`} className={`${card} block p-4 sm:p-5`}>
        <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${state.tone}`}>
                    <Icon icon={state.icon} className="h-4 w-4" aria-hidden="true" />{state.label}
                </span>
                {order.test && <span className="rounded-full bg-[var(--shop-logo)] px-2.5 py-1 text-xs font-semibold text-[var(--shop-on-primary)]">სატესტო</span>}
            </div>
            <time dateTime={new Date(order.createdAt).toISOString()} className="shrink-0 text-sm text-text-secondary">{timeFormat.format(new Date(order.createdAt))}</time>
        </div>

        <ul className="mt-4 grid grid-cols-4 gap-2.5 sm:gap-3">
            {shown.map((item, index) => <li key={index} className="min-w-0">
                {item.photoUrl
                    // eslint-disable-next-line @next/next/no-img-element -- ყიდვის დროს შენახული პატარა ფოტო
                    ? <img src={item.photoUrl} alt="" className="aspect-square w-full rounded-2xl bg-background object-cover" />
                    : <span className="flex aspect-square w-full items-center justify-center rounded-2xl bg-background"><Icon icon="solar:bag-4-linear" className="h-7 w-7 text-text-secondary" aria-hidden="true" /></span>}
                <p className="mt-1.5 truncate text-xs font-medium sm:text-sm">{item.productName}</p>
                <p className="text-xs text-text-secondary">×{Number(item.quantity)}</p>
            </li>)}
            {extra > 0 && <li className="flex aspect-square items-center justify-center rounded-2xl bg-background text-base font-semibold text-text-secondary" aria-label={`კიდევ ${extra} პროდუქტი`}>+{extra}</li>}
        </ul>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-border/60 pt-3">
            <span className="min-w-0 truncate text-sm text-text-secondary">{shops} · {order.items.length} პროდუქტი</span>
            <span className="flex shrink-0 items-center gap-1.5 font-bold">
                {money(order.total)}
                <Icon icon="solar:alt-arrow-right-linear" className="h-5 w-5 text-text-secondary" aria-hidden="true" />
            </span>
        </div>
    </Link>;
}
