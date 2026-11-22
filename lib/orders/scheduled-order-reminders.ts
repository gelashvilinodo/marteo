import "server-only";

import type { createPrismaClient } from "@/lib/prisma";
import { hasBusinessAccess } from "@/lib/business/permissions";
import { sendPushToUsers } from "@/lib/push/web-push";
import { planStateFrom } from "@/lib/subscription/plan-state";
import { addShipDays, formatShipDayLong, shipDayFromDb, shipDayToDb, tbilisiToday } from "./scheduled-ship";

type Client = ReturnType<typeof createPrismaClient>;
type Claimed = { id: string; number: number | null; scheduledShipDate: Date };
type Reminder = { id: string; number: number | null; day: string };

/**
 * დღეში ერთხელ, 10:00-ზე (worker.mjs): დაგეგმილი გაგზავნის შეხსენება.
 * - წინა დღეს: „ხვალ გასაგზავნია“;
 * - იმ დღეს: თუ შეკვეთა ჯერ ისევ „მუშავდება“ სტატუსშია;
 * - დაგვიანებისას: ყოველდღე ერთხელ, სანამ არ გაიგზავნება ან თარიღი არ შეიცვლება.
 * გაგზავნილ/გაუქმებულ შეკვეთას scheduledShipDate ეშლება, ამიტომ მასზე აღარაფერი მოდის.
 * ბიზნესზე ერთი შეჯამებული პუში და შიდა შეტყობინება მფლობელს და შეკვეთების უფლების მქონე თანამშრომლებს.
 * scheduleRemindedOn ჯერ ინიშნება, მერე იგზავნება: იმავე დღეს განმეორებითი გაშვება დუბლიკატს ვერ გააგზავნის.
 */
export async function deliverScheduledOrderReminders(prisma: Client, now = new Date()) {
    const today = tbilisiToday(now);
    const tomorrow = addShipDays(today, 1);
    const todayDb = shipDayToDb(today)!;
    const tomorrowDb = shipDayToDb(tomorrow)!;
    const candidates = await prisma.$queryRaw<{ businessId: string }[]>`
        SELECT DISTINCT "businessId" FROM "Order"
        WHERE status = 'PROCESSING' AND "deletedAt" IS NULL AND "deleteRequestedAt" IS NULL
            AND "scheduledShipDate" <= ${tomorrowDb}::date
            AND ("scheduleRemindedOn" IS NULL OR "scheduleRemindedOn" < ${todayDb}::date)
    `;
    if (!candidates.length) return 0;

    const businesses = await prisma.business.findMany({
        where: { id: { in: candidates.map(row => row.businessId) } },
        select: {
            id: true, name: true,
            subscription: { select: { plan: true, status: true, expiresAt: true } },
            memberships: {
                where: { status: "ACTIVE", user: { status: "ACTIVE" } },
                select: { userId: true, role: true, permissions: true, readOnly: true, status: true },
            },
        },
    });

    let sent = 0;
    for (const business of businesses) {
        // დაბლოკილ გეგმაზე არ ინიშნება: გეგმის აღდგენის შემდეგ შეხსენება მაინც მოვა.
        if (planStateFrom(business.subscription, now).locked) continue;
        const userIds = business.memberships.filter(member => hasBusinessAccess(member, "ORDERS", "view")).map(member => member.userId);
        if (!userIds.length) continue;
        try {
            const claimed = await prisma.$queryRaw<Claimed[]>`
                UPDATE "Order" SET "scheduleRemindedOn" = ${todayDb}::date
                WHERE id IN (
                    SELECT id FROM "Order"
                    WHERE "businessId" = ${business.id} AND status = 'PROCESSING'
                        AND "deletedAt" IS NULL AND "deleteRequestedAt" IS NULL
                        AND "scheduledShipDate" <= ${tomorrowDb}::date
                        AND ("scheduleRemindedOn" IS NULL OR "scheduleRemindedOn" < ${todayDb}::date)
                    FOR UPDATE SKIP LOCKED
                )
                RETURNING id, number, "scheduledShipDate"
            `;
            if (!claimed.length) continue;
            const reminders = claimed
                .map(row => ({ id: row.id, number: row.number, day: shipDayFromDb(row.scheduledShipDate)! }))
                .sort((a, b) => a.day.localeCompare(b.day) || (a.number ?? 0) - (b.number ?? 0));
            const message = scheduledRemindersMessage(business, reminders, today);
            await prisma.notification.createMany({
                data: userIds.map(userId => ({
                    userId, businessId: business.id, kind: "ORDER_SCHEDULE" as const,
                    title: message.title, body: message.body,
                    actionLabel: message.actionLabel, actionUrl: message.url,
                    dedupeKey: `order-schedule:${business.id}:${today}:${userId}`,
                    deliverAt: now, createdAt: now,
                })),
                skipDuplicates: true,
            });
            await sendPushToUsers(prisma, userIds, {
                title: message.title, body: message.body, url: message.url,
                tag: `order-schedule-${business.id}`, businessId: business.id,
            }).catch(() => console.error("Scheduled order push failed"));
            sent += 1;
        } catch (error) {
            // ერთი ბიზნესის შეცდომა დანარჩენებს არ აჩერებს.
            console.error("Scheduled order reminder failed", error instanceof Error ? error.name : "UnknownError");
        }
    }
    return sent;
}

const label = (order: Reminder) => order.number ? `#${order.number}` : "უნომრო";

export function scheduledRemindersMessage(business: { id: string; name: string }, orders: Reminder[], today: string) {
    const tomorrow = addShipDays(today, 1);
    const overdue = orders.filter(order => order.day < today);
    const due = orders.filter(order => order.day === today);
    const upcoming = orders.filter(order => order.day === tomorrow);
    const single = orders.length === 1 ? orders[0] : null;
    const name = business.name;

    if (single) {
        const order = `შეკვეთა ${label(single)}`;
        if (overdue.length) {
            return {
                title: `დაგეგმილი შეკვეთა დაგვიანდა · ${name}`,
                body: `${order} ${formatShipDayLong(single.day)} უნდა გაგზავნილიყო. გაგზავნის შემდეგ გადაიყვანეთ „გაგზავნილზე“ ან შეცვალეთ გაგზავნის თარიღი.`,
                actionLabel: "თარიღის შეცვლა",
                url: orderUrl(single, true),
            };
        }
        if (due.length) {
            return {
                title: `დღეს გასაგზავნია · ${name}`,
                body: `${order} დღეს არის დაგეგმილი. გაგზავნის შემდეგ გადაიყვანეთ „გაგზავნილზე“, ან საჭიროებისას შეცვალეთ თარიღი.`,
                actionLabel: "შეკვეთის ნახვა",
                url: orderUrl(single, false),
            };
        }
        return {
            title: `ხვალ გასაგზავნია · ${name}`,
            body: `${order} ხვალ, ${formatShipDayLong(single.day)} არის დაგეგმილი. მოამზადეთ დროულად.`,
            actionLabel: "დაგეგმილის ნახვა",
            url: "/dashboard/orders?view=scheduled",
        };
    }

    const parts = [
        overdue.length && `დაგვიანებული: ${overdue.map(label).join(", ")}`,
        due.length && `დღეს: ${due.map(label).join(", ")}`,
        upcoming.length && `ხვალ: ${upcoming.map(label).join(", ")}`,
    ].filter(Boolean);
    const urgent = overdue.length > 0 || due.length > 0;
    return {
        title: overdue.length
            ? `დაგეგმილი შეკვეთები დაგვიანდა · ${name}`
            : due.length ? `დღეს ${due.length} შეკვეთაა გასაგზავნი · ${name}` : `ხვალ ${upcoming.length} შეკვეთაა გასაგზავნი · ${name}`,
        body: `${parts.join(" · ")}. ${urgent ? "გაგზავნის შემდეგ გადაიყვანეთ „გაგზავნილზე“ ან შეცვალეთ თარიღი." : "მოამზადეთ დროულად."}`,
        actionLabel: "შეკვეთების ნახვა",
        // დღევანდელი და დაგვიანებული „მიმდინარე“ სიაშია (გამოყოფილი); ხვალინდელი ჯერ „დაგეგმილშია“.
        url: urgent ? "/dashboard/orders?period=all&sort=date-asc" : "/dashboard/orders?view=scheduled",
    };
}

function orderUrl(order: Reminder, reschedule: boolean) {
    const params = new URLSearchParams({ period: "all" });
    if (order.number) params.set("q", String(order.number));
    // შეკვეთების გვერდი ამ პარამეტრით რედაქტირების ფანჯარას ხსნის, სადაც თარიღი იცვლება.
    if (reschedule) params.set("reschedule", order.id);
    return `/dashboard/orders?${params}`;
}
