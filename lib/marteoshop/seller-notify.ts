import "server-only";
import type { createPrismaClient } from "@/lib/prisma";
import { hasBusinessAccess } from "@/lib/business/permissions";
import { sendPushToUsers } from "@/lib/push/web-push";
import { escapeHtml } from "@/lib/security/html";
import { money } from "@/lib/marteoshop/money";
import { SHOP_DELIVERY_ZONES } from "@/lib/marteoshop/delivery";
import { sendShopMail, shopAppUrl, shopItemsTable, shopMailLayout } from "@/lib/marteoshop/buyer-email";
import type { ShopOrderItem } from "@/lib/marteoshop/purchase";

type Client = ReturnType<typeof createPrismaClient>;

/**
 * ახალი marteoShop-ის შეკვეთა: თითო მაღაზიის მფლობელს და შეკვეთების უფლების მქონე თანამშრომლებს შიდა შეტყობინება და პუში
 * („დაადასტურეთ“). ყიდვის ტრანზაქციის შემდეგ ეშვება; შეცდომა ყიდვას არ აფუჭებს. dedupeKey — ორჯერ არ მოვა.
 */
export async function notifySellersOfShopOrder(prisma: Client, shopOrderId: string) {
    const orders = await prisma.order.findMany({
        where: { shopOrderId },
        select: {
            id: true, number: true, businessId: true, courierFee: true,
            items: { where: { isActive: true }, select: { quantity: true, unitPrice: true } },
            shopOrder: { select: { test: true, firstName: true, lastName: true, zone: true, address: true, comment: true, items: true } },
            business: {
                select: {
                    name: true, shopEmail: true,
                    memberships: {
                        where: { status: "ACTIVE", user: { status: "ACTIVE" } },
                        select: { userId: true, role: true, permissions: true, readOnly: true, status: true, user: { select: { email: true } } },
                    },
                },
            },
        },
    });
    for (const order of orders) {
        const members = order.business.memberships.filter(member => hasBusinessAccess(member, "ORDERS", "view"));
        const userIds = members.map(member => member.userId);
        const hasUsers = userIds.length > 0;
        const total = order.items.reduce((sum, item) => sum + Number(item.unitPrice) * Number(item.quantity), Number(order.courierFee));
        const label = order.number ? `#${order.number}` : "";
        const title = `ახალი შეკვეთა marteoShop-იდან${order.shopOrder?.test ? " (სატესტო)" : ""} · ${order.business.name}`;
        const body = `შეკვეთა ${label} — ${total.toLocaleString("en-US", { maximumFractionDigits: 2 })} ₾, გადახდილია. დაადასტურეთ, რომ მყიდველმა იცოდეს, რომ შეკვეთა მიღებულია.`;
        const params = new URLSearchParams({ period: "all" });
        if (order.number) params.set("q", String(order.number));
        const url = `/dashboard/orders?${params}`;
        if (hasUsers) try {
            await prisma.notification.createMany({
                data: userIds.map(userId => ({
                    userId, businessId: order.businessId, kind: "SHOP_ORDER" as const,
                    title, body, actionLabel: "შეკვეთის ნახვა", actionUrl: url,
                    dedupeKey: `shop-order:${order.id}:${userId}`,
                })),
                skipDuplicates: true,
            });
            await sendPushToUsers(prisma, userIds, { title, body, url, tag: `shop-order-${order.id}`, businessId: order.businessId, requireInteraction: true });
        } catch (error) {
            console.error("Shop order notification failed", error instanceof Error ? error.name : "UnknownError");
        }
        // ელფოსტაც: თითო მიმღებს ერთხელ (შეცდომა სხვებს არ აჩერებს).
        const purchase = order.shopOrder;
        if (!purchase) continue;
        const items = (purchase.items as ShopOrderItem[]).filter(item => item.businessId === order.businessId);
        const zone = SHOP_DELIVERY_ZONES.find(entry => entry.value === purchase.zone)?.label ?? "";
        const html = shopMailLayout({
            title: `ახალი შეკვეთა ${escapeHtml(label)} marteoShop-იდან`,
            intro: `„${escapeHtml(order.business.name)}“-ს marteoShop-იდან ახალი შეკვეთა შემოუვიდა. შეკვეთა უკვე გადახდილია — გთხოვთ, დაადასტუროთ მართეოში, რომ მყიდველმა იცოდეს, რომ შეკვეთა მიღებულია.`,
            body: `${shopItemsTable(items)}
      <p style="margin:12px 0 0;font-size:15px;font-weight:700;text-align:right">ჯამი (მიწოდებით): ${escapeHtml(money(total.toFixed(2)))}</p>
      <p style="margin:16px 0 0;font-size:14px;line-height:1.6;color:#55606e">მიმღები: ${escapeHtml(`${purchase.firstName} ${purchase.lastName}`)}<br>მისამართი: ${escapeHtml([zone, purchase.address].filter(Boolean).join(", "))}${purchase.comment ? `<br>კომენტარი კურიერისთვის: ${escapeHtml(purchase.comment)}` : ""}</p>`,
            button: { label: "შეკვეთის დადასტურება", href: shopAppUrl(url) },
            test: purchase.test && "სატესტო შეკვეთა · ნამდვილი გადახდა არ ყოფილა",
            signoff: "წარმატებულ გაყიდვებს გისურვებთ!<br>მართეოს გუნდი",
        });
        const subject = `marteoShop - ახალი შეკვეთა ${label}${purchase.test ? " (სატესტო)" : ""} · ${order.business.name}`;
        // მიმღებები: მაღაზიის ელფოსტა (პარამეტრებიდან) + მფლობელი / თანამშრომლები; ერთი მისამართი — ერთი წერილი.
        const recipients = [...new Set([order.business.shopEmail, ...members.map(member => member.user.email)]
            .filter((email): email is string => Boolean(email?.trim())).map(email => email.trim().toLowerCase()))];
        for (const email of recipients) {
            await sendShopMail(prisma, "seller-new", `${order.id}:${email}`, email, subject, html)
                .catch(error => console.error("Shop seller email failed", error instanceof Error ? error.name : "UnknownError"));
        }
    }
}
