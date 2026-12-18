import "server-only";
import { Resend } from "resend";
import { createPrismaClient } from "@/lib/prisma";
import { readServerSetting } from "@/lib/auth/send-password-reset-email";
import { devDeliveryToConsole, logDevDelivery } from "@/lib/dev/dev-delivery";
import { escapeHtml } from "@/lib/security/html";
import { reserveLimits } from "@/lib/security/rate-limit";
import { runInBackground } from "@/lib/push/web-push";
import { sendTracked } from "@/lib/email/email-log";
import { money } from "@/lib/marteoshop/money";
import type { ShopOrderItem } from "@/lib/marteoshop/purchase";

/**
 * marteoShop-ის მყიდველის წერილები: „შეკვეთა მიღებულია“, „შეკვეთა დადასტურდა“ (როცა ყველა მაღაზიამ დაადასტურა)
 * და „შეკვეთა გაიგზავნა“ (თითო მაღაზიაზე — SMS-ის ნაცვლად). თითო წერილი ერთხელ იგზავნება (claim ქვემოთ).
 * ვერ გაგზავნა ყიდვას / სტატუსის შეცვლას არ აფუჭებს.
 */

const RESERVED_EMAIL = /@(?:[^@]+\.)?(?:invalid|test|example|localhost)$|@example\.(?:com|org|net)$/i;
const NAVY = "#0F1C2E";
const LIME = "#C4F000";

type Kind = "placed" | "confirmed" | "shipped" | "seller-new";
type Client = ReturnType<typeof createPrismaClient>;

// ერთი წერილი — ერთხელ: ატომური ჩანაწერი (60 დღე) იმავე ცხრილში, რასაც ლიმიტები იყენებს; ასევე ითვლება ელფოსტის დღიურ ზღვარში.
async function claim(prisma: Client, key: string) {
    try {
        await reserveLimits(prisma, [
            { scope: "shop-buyer-mail", identity: key, maximum: 1, seconds: 60 * 86400 },
            { scope: "email-global-day", identity: "all", maximum: Number(process.env.EMAIL_DAILY_SEND_LIMIT) || 500, seconds: 86400 },
        ]);
        return true;
    } catch {
        return false;
    }
}

export function shopAppUrl(path: string) {
    return new URL(path, readServerSetting("APP_URL") || "https://marteo.ge").toString();
}

function orderUrl(id: string) {
    return new URL(`/shop/buy/done/${id}`, readServerSetting("APP_URL") || "https://marteo.ge").toString();
}

export function shopMailLayout({ title, intro, body, button, test, signoff = "გმადლობთ, რომ marteoShop-ს ენდობით.<br>marteoShop-ის გუნდი" }: { title: string; intro: string; body: string; button: { label: string; href: string }; test: boolean | string; signoff?: string }) {
    return `<div style="background:#f4f6f8;padding:24px 12px;font-family:Arial,sans-serif;color:${NAVY}">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:18px;overflow:hidden">
    <div style="background:${NAVY};padding:20px 24px;font-size:22px;font-weight:700;color:#ffffff">marteo<span style="color:${LIME}">Shop</span></div>
    <div style="padding:24px">
      ${test ? `<p style="margin:0 0 16px;display:inline-block;background:${LIME};color:${NAVY};font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px">${typeof test === "string" ? test : "სატესტო შეკვეთა · თანხა არ ჩამოგეჭრათ"}</p>` : ""}
      <h2 style="margin:0 0 12px;font-size:22px">${title}</h2>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.6">${intro}</p>
      ${body}
      <p style="margin:24px 0 0"><a href="${escapeHtml(button.href)}" style="display:inline-block;background:${LIME};color:${NAVY};font-weight:700;text-decoration:none;padding:12px 22px;border-radius:999px">${button.label}</a></p>
      <p style="margin:24px 0 0;font-size:14px;line-height:1.6;color:#55606e">${signoff}</p>
    </div>
  </div>
</div>`;
}

export function shopItemsTable(items: Array<Pick<ShopOrderItem, "productName" | "color" | "size" | "quantity" | "price">>) {
    return `<table style="width:100%;border-collapse:collapse;font-size:14px">${items.map(item => {
        const variant = [item.color, item.size].filter(Boolean).join(" · ");
        return `<tr><td style="padding:8px 0;border-bottom:1px solid #eef0f2">${escapeHtml(item.productName)}${variant ? `<br><span style="color:#55606e;font-size:12px">${escapeHtml(variant)}</span>` : ""}</td>
        <td style="padding:8px 0;border-bottom:1px solid #eef0f2;text-align:right;white-space:nowrap">${Number(item.quantity)} × ${escapeHtml(money(item.price))}</td></tr>`;
    }).join("")}</table>`;
}

export async function sendShopMail(prisma: Client, kind: Kind, key: string, to: string, subject: string, html: string) {
    if (RESERVED_EMAIL.test(to)) return;
    if (!await claim(prisma, `${kind}:${key}`)) return;
    if (devDeliveryToConsole()) { logDevDelivery("email", to, `shop ${kind} ${key}`); return; }
    const apiKey = readServerSetting("RESEND_API_KEY");
    const from = readServerSetting("RESEND_FROM_EMAIL");
    if (!apiKey || !from) return;
    const { error } = await sendTracked("shop-order", to, () => new Resend(apiKey).emails.send({ from, to: [to], subject, html }));
    if (error) throw new Error("Shop buyer email failed");
}

async function loadPurchase(prisma: Client, shopOrderId: string) {
    return prisma.shopOrder.findUnique({
        where: { id: shopOrderId },
        select: {
            id: true, firstName: true, test: true, total: true, address: true, items: true,
            customer: { select: { email: true } },
            orders: { select: { status: true, deletedAt: true, shopConfirmedAt: true, business: { select: { name: true } } } },
        },
    });
}

/** ყიდვისთანავე: „შეკვეთა მიღებულია, ველოდებით მაღაზი(ებ)ის დადასტურებას“. */
async function sendPlaced(shopOrderId: string) {
    const prisma = createPrismaClient();
    try {
        const purchase = await loadPurchase(prisma, shopOrderId);
        if (!purchase?.customer) return;
        const many = purchase.orders.length > 1;
        const html = shopMailLayout({
            title: `გმადლობთ შეკვეთისთვის, ${escapeHtml(purchase.firstName)}!`,
            intro: many
                ? `თქვენი შეკვეთა მიღებულია და გადაეგზავნა ${purchase.orders.length} მაღაზიას. ახლა ისინი შეკვეთას ამოწმებენ — როგორც კი ყველა დაადასტურებს, მაშინვე მოგწერთ.`
                : `თქვენი შეკვეთა მიღებულია და გადაეგზავნა მაღაზიას „${escapeHtml(purchase.orders[0]?.business.name ?? "")}“. ახლა ის შეკვეთას ამოწმებს — დადასტურებისთანავე მოგწერთ.`,
            body: `${shopItemsTable(purchase.items as ShopOrderItem[])}
      <p style="margin:12px 0 0;font-size:15px;font-weight:700;text-align:right">ჯამი: ${escapeHtml(money(purchase.total.toString()))}</p>
      <p style="margin:16px 0 0;font-size:14px;line-height:1.6;color:#55606e">მიწოდების მისამართი: ${escapeHtml(purchase.address)}</p>`,
            button: { label: "შეკვეთის ნახვა", href: orderUrl(purchase.id) },
            test: purchase.test,
        });
        await sendShopMail(prisma, "placed", purchase.id, purchase.customer.email, "marteoShop - შეკვეთა მიღებულია", html);
    } finally { await prisma.$disconnect(); }
}

/** როცა არცერთი მაღაზია აღარ ელოდება და ერთმა მაინც დაადასტურა: „შეკვეთა დადასტურდა“. სხვა შემთხვევაში არაფერს აკეთებს. */
async function sendConfirmedIfReady(shopOrderId: string) {
    const prisma = createPrismaClient();
    try {
        const purchase = await loadPurchase(prisma, shopOrderId);
        if (!purchase?.customer) return;
        const canceled = (order: (typeof purchase.orders)[number]) => Boolean(order.deletedAt) || order.status === "CANCELED" || order.status === "RETURNED";
        const active = purchase.orders.filter(order => !canceled(order));
        if (!active.length || active.some(order => !order.shopConfirmedAt)) return;
        const canceledShops = purchase.orders.filter(canceled).map(order => `„${escapeHtml(order.business.name)}“`);
        const html = shopMailLayout({
            title: "კარგი ამბავი — თქვენი შეკვეთა დადასტურდა",
            intro: active.length > 1
                ? "ყველა მაღაზიამ დაადასტურა თქვენი შეკვეთა და უკვე ამზადებს. თითოეული თავისი კურიერით გამოგიგზავნით — გაგზავნისას კიდევ მოგწერთ."
                : `მაღაზიამ „${escapeHtml(active[0].business.name)}“ დაადასტურა თქვენი შეკვეთა და უკვე ამზადებს. გაგზავნისას კიდევ მოგწერთ.`,
            body: canceledShops.length
                ? `<p style="margin:0;font-size:14px;line-height:1.6;color:#55606e">სამწუხაროდ, ${canceledShops.join(", ")} შეკვეთას ვერ შეასრულებს. დეტალები შეკვეთის გვერდზე ნახეთ.</p>`
                : "",
            button: { label: "შეკვეთის ნახვა", href: orderUrl(purchase.id) },
            test: purchase.test,
        });
        await sendShopMail(prisma, "confirmed", purchase.id, purchase.customer.email, "marteoShop - შეკვეთა დადასტურდა", html);
    } finally { await prisma.$disconnect(); }
}

/** მაღაზიამ შეკვეთა გაგზავნილად მონიშნა (SMS-ის ნაცვლად). ერთი მიწოდების ციკლი — ერთი წერილი. */
async function sendShipped(orderId: string) {
    const prisma = createPrismaClient();
    try {
        const order = await prisma.order.findFirst({
            where: { id: orderId, status: "SHIPPED", deletedAt: null, shopOrderId: { not: null } },
            select: {
                fulfillmentCycle: true, businessId: true,
                business: { select: { name: true } },
                shopOrder: { select: { id: true, firstName: true, test: true, address: true, items: true, customer: { select: { email: true } } } },
            },
        });
        const purchase = order?.shopOrder;
        if (!order || !purchase?.customer) return;
        const items = (purchase.items as ShopOrderItem[]).filter(item => item.businessId === order.businessId);
        const shopName = escapeHtml(order.business.name);
        const html = shopMailLayout({
            title: "თქვენი შეკვეთა გზაშია",
            intro: `${escapeHtml(purchase.firstName)}, მაღაზიამ „${shopName}“ თქვენი შეკვეთა კურიერს გადასცა — მალე მიიღებთ. კურიერი მოვა მისამართზე: ${escapeHtml(purchase.address)}.`,
            body: items.length ? shopItemsTable(items) : "",
            button: { label: "შეკვეთის ნახვა", href: orderUrl(purchase.id) },
            test: purchase.test,
        });
        await sendShopMail(prisma, "shipped", `${orderId}:${order.fulfillmentCycle}`, purchase.customer.email, `marteoShop - ${order.business.name}: შეკვეთა გაიგზავნა`, html);
    } finally { await prisma.$disconnect(); }
}

function background(task: Promise<void>, label: string) {
    return runInBackground(task.catch(error => console.error(label, error instanceof Error ? error.name : "UnknownError")));
}

export const queueShopPlacedEmail = (shopOrderId: string) => background(sendPlaced(shopOrderId), "Shop placed email failed");
export const queueShopConfirmedEmail = (shopOrderId: string) => background(sendConfirmedIfReady(shopOrderId), "Shop confirmed email failed");
export const queueShopShippedEmails = (orderIds: readonly string[]) =>
    background(Promise.all(orderIds.map(id => sendShipped(id))).then(() => undefined), "Shop shipped email failed");
