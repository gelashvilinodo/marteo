import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@iconify/react";
import { getAdminUser } from "@/lib/admin/authorization";
import { createPgReader } from "@/lib/database/pg-reader";
import { getShopCustomer } from "@/lib/marteoshop/customer-auth";
import { getShopOrderSummary, shopPurchaseState } from "@/lib/marteoshop/purchase";
import { SHOP_DELIVERY_ZONES } from "@/lib/marteoshop/delivery";
import { money } from "@/lib/marteoshop/money";
import { quantityLabel } from "@/lib/orders/quantity";
import ShopOrderAutoRefresh from "@/components/shop/ShopOrderAutoRefresh";

export const dynamic = "force-dynamic";

const card = "rounded-[24px] bg-surface shadow-[0_10px_28px_-16px_rgba(15,28,46,0.25)] ring-1 ring-black/[0.04] dark:ring-white/[0.06]";

// მაღაზიის შეკვეთის მდგომარეობა მყიდველისთვის.
const STATES = {
    waiting: { label: "ელოდება დადასტურებას", icon: "solar:clock-circle-linear", tone: "bg-warning/10 text-warning" },
    confirmed: { label: "დადასტურდა", icon: "solar:check-circle-linear", tone: "bg-success/10 text-success" },
    canceled: { label: "გაუქმდა", icon: "solar:close-circle-linear", tone: "bg-danger/10 text-danger" },
} as const;

/** ყიდვის შემდეგ: „შეკვეთა მიღებულია“, თითო მაღაზიის შეკვეთის ნომერი, ნაყიდი, მიწოდების მისამართი და ჯამი. მხოლოდ თავის ყიდვას ხედავს. */
export default async function ShopBuyDonePage({ params }: { params: Promise<{ id: string }> }) {
    if (!await getAdminUser()) notFound();
    const customer = await getShopCustomer();
    if (!customer) notFound();
    const { id } = await params;
    if (!/^[a-z0-9]{20,40}$/.test(id)) notFound();
    const reader = createPgReader();
    const order = await getShopOrderSummary(reader, customer.id, id).finally(() => reader.$disconnect());
    if (!order) notFound();

    // საერთო მდგომარეობა: სანამ ერთი მაინც ელოდება — „მუშავდება“; ყველა დადასტურდა — „დადასტურდა“; ყველა გაუქმდა — „გაუქმდა“.
    const overall = shopPurchaseState(order.shops);
    const waiting = overall === "waiting";
    const allCanceled = overall === "canceled";
    const someCanceled = order.shops.some(shop => shop.state === "canceled");
    const many = order.shops.length > 1;
    const head = allCanceled
        ? { icon: "solar:close-circle-bold", title: "შეკვეთა გაუქმდა", text: many ? "მაღაზიებმა შეკვეთა ვერ მიიღეს." : "მაღაზიამ შეკვეთა ვერ მიიღო." }
        : waiting
            ? { icon: "solar:clock-circle-bold", title: "შეკვეთა მიღებულია — მუშავდება", text: many ? "მაღაზიები შეკვეთას ადასტურებენ. როცა ყველა დაადასტურებს, აქ გამოჩნდება." : "მაღაზია შეკვეთას ადასტურებს. დადასტურებისას აქ გამოჩნდება." }
            : { icon: "solar:check-circle-bold", title: "შეკვეთა დადასტურდა", text: someCanceled ? "დადასტურებული შეკვეთები გამოგეგზავნებათ; გაუქმებული იხილეთ ქვემოთ." : many ? "ყველა მაღაზიამ დაადასტურა — თითოეული თავისი კურიერით გამოგიგზავნით." : "მაღაზიამ დაადასტურა — ის თავისი კურიერით გამოგიგზავნით." };

    const zone = SHOP_DELIVERY_ZONES.find(item => item.value === order.zone)?.label ?? order.zone;
    const phone = order.phone.replace(/^\+995(5\d{2})(\d{2})(\d{2})(\d{2})$/, "$1 $2 $3 $4");

    return <main className="mx-auto max-w-3xl px-4 pb-16 pt-10 sm:px-6">
        <div className="flex flex-col items-center text-center">
            {waiting && <ShopOrderAutoRefresh />}
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#0f1c2e] text-[var(--shop-logo)]">
                <Icon icon={head.icon} className="h-9 w-9" aria-hidden="true" />
            </span>
            <h1 className="mt-5 text-2xl font-bold sm:text-3xl">{head.title}</h1>
            <p className="mt-2 max-w-md text-sm text-text-secondary" role="status">{head.text}</p>
            {order.test && <p className="mt-4 flex items-center gap-2 rounded-full border border-warning/40 bg-warning/10 px-4 py-2 text-sm">
                <Icon icon="solar:test-tube-linear" className="h-5 w-5 shrink-0 text-warning" aria-hidden="true" />სატესტო ყიდვა — თანხა არ ჩამოჭრილა.
            </p>}
        </div>

        <div className="mt-8 space-y-4">
            {order.shops.map(shop => {
                const items = order.items.filter(item => item.businessId === shop.businessId);
                return <section key={shop.businessId} className={`${card} p-5`} aria-label={shop.name}>
                    <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-0.5 ring-2 ring-[var(--shop-logo)]">
                            {/* eslint-disable-next-line @next/next/no-img-element -- მაღაზიის პატარა ლოგო */}
                            {shop.logoUrl ? <img src={shop.logoUrl} alt="" className="h-full w-full rounded-full object-contain" />
                                : <span className="font-black text-[#0f1c2e]">{shop.name.trim().slice(0, 1).toUpperCase()}</span>}
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="truncate font-bold">{shop.slug ? <Link href={`/shop/${shop.slug}`} className="hover:underline">{shop.name}</Link> : shop.name}</p>
                            {shop.number !== null && <p className="text-xs text-text-secondary">შეკვეთა #{shop.number}</p>}
                        </div>
                        <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${STATES[shop.state].tone}`}>
                            <Icon icon={STATES[shop.state].icon} className="h-4 w-4" aria-hidden="true" />{STATES[shop.state].label}
                        </span>
                    </div>
                    <ul className="mt-4 space-y-2.5">
                        {items.map(item => <li key={item.variantId} className="flex items-center gap-3">
                            <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-white ring-1 ring-black/[0.06]">
                                {/* eslint-disable-next-line @next/next/no-img-element -- პატარა ფოტო */}
                                {item.photoUrl && <img src={item.photoUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />}
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="line-clamp-2 text-sm font-semibold leading-snug">{item.productName}</p>
                                <p className="truncate text-xs text-text-secondary">{[item.color, item.size].filter(Boolean).join(" · ")} · {quantityLabel(item.quantity, item.unit ?? "PCS")}</p>
                            </div>
                            <span className="shrink-0 text-sm font-semibold">{money(String(Number(item.price) * item.quantity))}</span>
                        </li>)}
                    </ul>
                    <p className="mt-3 flex items-center gap-2 text-xs text-text-secondary">
                        <Icon icon="solar:delivery-linear" className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="flex-1">მიწოდება</span>
                        <span className="font-semibold text-text-primary">{Number(shop.courierFee) > 0 ? money(shop.courierFee) : "უფასო"}</span>
                    </p>
                </section>;
            })}

            <section className={`${card} p-5`} aria-labelledby="done-delivery">
                <h2 id="done-delivery" className="font-bold">მიწოდება</h2>
                <dl className="mt-3 space-y-1.5 text-sm">
                    <div className="flex gap-3"><dt className="w-24 shrink-0 text-text-secondary">მიმღები</dt><dd>{order.firstName} {order.lastName}</dd></div>
                    <div className="flex gap-3"><dt className="w-24 shrink-0 text-text-secondary">ტელეფონი</dt><dd>{phone}</dd></div>
                    <div className="flex gap-3"><dt className="w-24 shrink-0 text-text-secondary">მისამართი</dt><dd className="min-w-0 break-words">{zone}, {order.address}</dd></div>
                    {order.comment && <div className="flex gap-3"><dt className="w-24 shrink-0 text-text-secondary">კომენტარი</dt><dd className="min-w-0 break-words">{order.comment}</dd></div>}
                </dl>
                <p className="mt-4 flex justify-between border-t border-border pt-3 text-base font-bold"><span>ჯამი</span><span>{money(order.total)}</span></p>
            </section>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/shop/orders" className="inline-flex h-12 items-center gap-2 rounded-full border border-border bg-surface px-6 font-bold transition hover:bg-background">
                <Icon icon="solar:bag-check-linear" className="h-5 w-5" aria-hidden="true" />ჩემი შეკვეთები
            </Link>
            <Link href="/shop" className="inline-flex h-12 items-center gap-2 rounded-full bg-[var(--shop-logo)] px-6 font-bold text-[var(--shop-on-primary)] transition hover:brightness-95">
                <Icon icon="solar:shop-2-linear" className="h-5 w-5" aria-hidden="true" />მაღაზიაში დაბრუნება
            </Link>
        </div>
    </main>;
}
