import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { getAppOrigin } from "@/lib/auth/send-password-reset-email";
import { enforceTeamLimits } from "@/lib/business/team-manage";
import { notifyPaymentConfirmed } from "@/lib/notifications/sync";
import {
    BogError, bogConfigured, chargeSavedCard, createBogOrder, deleteSavedCard, getBogReceipt, saveCardForSubscription, type BogReceipt,
} from "@/lib/payments/bog";
import { priceForBusiness } from "./billing";
import { PlanActionError, quoteForBusiness } from "./manage";
import { notifyOwners, notifyPaymentFailed, queueNoticeChannels } from "./notices";
import { addBillingMonths } from "./period";
import { INTERVAL_ADJECTIVES, INTERVAL_LABELS, INTERVAL_MONTHS, isBillingInterval, isPaidTier, periodPrice, PLAN_ADJECTIVES, PLAN_LABELS, type BillingInterval, type PaidTier } from "./plans";
import { SMS_PACKS } from "./plan-catalog";
import { applyPlanMode } from "./server";
import { sendAdminPush } from "@/lib/admin/admin-push";

const DAY = 86_400_000;
const HOUR = 3_600_000;
// ავტოგანახლება: ვადამდე 2 საათით ადრე, მერე 1 და 3 დღის შემდეგ. ამის შემდეგ მფლობელი ხელით იხდის.
const RENEWAL_ATTEMPTS_AT = [-2 * HOUR, DAY, 3 * DAY];
// ამაზე ძველი პასუხგაუცემელი მცდელობის სტატუსს ბანკს თავად ვეკითხებით (callback შეიძლება დაიკარგოს).
const POLL_AFTER_MS = 60_000;
// გეგმის ჩართვა ~15 მოთხოვნაა ბაზაში; Prisma-ს ნაგულისხმევი 5 წამი Cloudflare-დან შეიძლება არ ეყოს.
const TX_OPTIONS = { maxWait: 10_000, timeout: 30_000 };
// callback-ზე: თუ ბანკი სტატუსს ჯერ საბოლოოდ არ აჩვენებს, რამდენიმე წამში ისევ ვეკითხებით.
const CALLBACK_RECHECK_MS = [2_000, 4_000];
const REFUND_STATUSES = new Set(["refund_requested", "refunded", "refunded_partially"]);

// Apple Pay / Google Pay: ბანკი თანხას მაშინვე ჩამოჭრის, მაგრამ გადახდა ~15 წუთი "processing"-შია.
// ამ დროს ახალი გადახდა ორჯერ ჩამოჭრიდა თანხას, ამიტომ ასეთ გადახდას ვპოულობთ (ჯერ ბანკს ვეკითხებით).
const PROCESSING_WINDOW_MS = 30 * 60_000;
export async function findProcessingCheckout(prisma: PrismaClient, businessId: string) {
    const row = await prisma.bankPayment.findFirst({
        where: { businessId, kind: "CHECKOUT", status: "PENDING", bankStatus: "processing", bankOrderId: { not: null }, createdAt: { gt: new Date(Date.now() - PROCESSING_WINDOW_MS) } },
        orderBy: { createdAt: "desc" },
        select: { id: true, bankOrderId: true, plan: true, amount: true },
    });
    if (!row) return null;
    if (bogConfigured()) {
        const status = await syncBankOrder(prisma, row.bankOrderId!).catch(() => "PENDING" as const);
        if (status !== "PENDING") return null;
    }
    return { id: row.id, plan: row.plan, amount: row.amount.toFixed(2) };
}

// გადახდის დაწყება: ბანკში იქმნება შეკვეთა, ბარათი ავტოგანახლებისთვის ინახება და მომხმარებელი
// ბანკის გვერდზე გადადის. გეგმა მხოლოდ დადასტურებული გადახდის შემდეგ ირთვება (applyBankReceipt).
export async function startCheckout(prisma: PrismaClient, userId: string, businessId: string, target: unknown, period: unknown = "MONTHLY") {
    if (!isPaidTier(target)) throw new PlanActionError("გეგმა არასწორია.");
    const interval: BillingInterval = isBillingInterval(period) ? period : "MONTHLY";
    if (!bogConfigured()) throw new PlanActionError("ბარათით გადახდა დროებით მიუწვდომელია. სცადეთ მოგვიანებით.", 503);
    const { quote, current } = await quoteForBusiness(prisma, userId, businessId, target, interval);
    if (current.tier === target && current.interval === interval) throw new PlanActionError("ეს უკვე თქვენი გეგმაა.", 409);
    if (quote.kind === "downgrade") throw new PlanActionError("დაბალ გეგმაზე გადასვლას გადახდა არ სჭირდება.", 409);
    if (quote.amountDue <= 0) throw new PlanActionError("გადასახდელი თანხა არასწორია.", 409);
    if (await findProcessingCheckout(prisma, businessId)) {
        throw new PlanActionError("წინა გადახდა ჯერ მუშავდება. გეგმა მისი დადასტურებისთანავე ჩაირთვება (შეიძლება დაახლოებით 15 წუთი დასჭირდეს). ხელახლა გადახდა საჭირო არ არის.", 409);
    }
    const business = await prisma.business.findUnique({ where: { id: businessId }, select: { name: true } });
    const row = await prisma.bankPayment.create({
        data: { businessId, userId, kind: "CHECKOUT", plan: target, interval, amount: quote.amountDue.toFixed(2), bonusDays: quote.kind === "upgrade" ? quote.days : 0 },
        select: { id: true },
    });
    const back = `${getAppOrigin()}/dashboard/billing?payment=${row.id}`;
    try {
        const order = await createBogOrder({
            externalOrderId: row.id,
            amount: quote.amountDue,
            itemId: `plan-${target.toLowerCase()}${interval === "YEARLY" ? "-yearly" : ""}`,
            description: `MARTEO ${PLAN_LABELS[target]} (${INTERVAL_LABELS[interval]}) - ${business?.name ?? ""}`.slice(0, 120),
            successUrl: back,
            failUrl: back,
            idempotencyKey: randomUUID(),
        });
        await prisma.bankPayment.update({ where: { id: row.id }, data: { bankOrderId: order.orderId } });
        await saveCardForSubscription(order.orderId);
        return order.redirectUrl;
    } catch (error) {
        await prisma.bankPayment.update({ where: { id: row.id }, data: { status: "REJECTED", bankStatus: "request_failed" } });
        console.error("BOG checkout failed", error instanceof BogError ? `${error.message} ${error.status}` : error instanceof Error ? error.name : "UnknownError");
        throw new PlanActionError("ბანკთან დაკავშირება ვერ მოხერხდა. სცადეთ ხელახლა.", 502);
    }
}

// SMS პაკეტის ყიდვა: ერთჯერადი გადახდა, ბარათი არ ინახება. პაკეტი მხოლოდ დადასტურებული გადახდის შემდეგ ემატება.
// თანხა სერვერის ფასების სიიდან მოდის, კლიენტი მხოლოდ რაოდენობას ირჩევს.
export async function startSmsPackCheckout(prisma: PrismaClient, userId: string, businessId: string, count: unknown) {
    const pack = SMS_PACKS.find(item => item.count === count);
    if (!pack) throw new PlanActionError("პაკეტი არასწორია.");
    if (!bogConfigured()) throw new PlanActionError("ბარათით გადახდა დროებით მიუწვდომელია. სცადეთ მოგვიანებით.", 503);
    const [business, subscription] = await Promise.all([
        prisma.business.findUnique({ where: { id: businessId }, select: { name: true } }),
        prisma.subscription.findUnique({ where: { businessId }, select: { plan: true } }),
    ]);
    const row = await prisma.bankPayment.create({
        data: { businessId, userId, kind: "SMS_PACK", plan: subscription?.plan ?? "FREE", amount: pack.price.toFixed(2), smsCount: pack.count },
        select: { id: true },
    });
    const back = `${getAppOrigin()}/dashboard/business-settings?sms-payment=${row.id}#sms-settings`;
    try {
        const order = await createBogOrder({
            externalOrderId: row.id,
            amount: pack.price,
            itemId: `sms-${pack.count}`,
            description: `MARTEO ${pack.count} SMS - ${business?.name ?? ""}`.slice(0, 120),
            successUrl: back,
            failUrl: back,
            idempotencyKey: randomUUID(),
        });
        await prisma.bankPayment.update({ where: { id: row.id }, data: { bankOrderId: order.orderId } });
        return order.redirectUrl;
    } catch (error) {
        await prisma.bankPayment.update({ where: { id: row.id }, data: { status: "REJECTED", bankStatus: "request_failed" } });
        console.error("BOG SMS pack checkout failed", error instanceof BogError ? `${error.message} ${error.status}` : error instanceof Error ? error.name : "UnknownError");
        throw new PlanActionError("ბანკთან დაკავშირება ვერ მოხერხდა. სცადეთ ხელახლა.", 502);
    }
}

// ბანკის პასუხის (callback, დაბრუნება ან cron) დამუშავება. სტატუსი ყოველთვის ბანკის API-დან მოდის.
// განმეორებით გამოძახება უსაფრთხოა: გადახდა მხოლოდ ერთხელ აღირიცხება.
export async function applyBankReceipt(prisma: PrismaClient, receipt: BogReceipt) {
    const row = await prisma.bankPayment.findUnique({ where: { bankOrderId: receipt.order_id } });
    const status = receipt.order_status?.key ?? "";
    // დაბრუნების შედეგი (ადმინმა მოითხოვა): მხოლოდ ბანკის სტატუსს ვინახავთ, გეგმა უკვე დამუშავებულია.
    if (row?.status === "COMPLETED" && REFUND_STATUSES.has(status) && status !== row.bankStatus) {
        await prisma.bankPayment.update({ where: { id: row.id }, data: { bankStatus: status } });
        return row.status;
    }
    if (!row || row.status !== "PENDING") return row?.status ?? null;
    const cardMask = receipt.payment_detail?.payer_identifier?.slice(-8) ?? null;
    if (status === "completed") {
        const paid = Number(receipt.purchase_units?.transfer_amount ?? receipt.purchase_units?.request_amount ?? 0);
        if (Math.abs(paid - Number(row.amount)) > 0.009) {
            console.error("BOG paid amount mismatch", row.id);
            await prisma.bankPayment.update({ where: { id: row.id }, data: { bankStatus: "amount_mismatch" } });
            return "PENDING";
        }
        await completePayment(prisma, row.id, cardMask);
        return "COMPLETED";
    }
    if (status === "rejected") {
        await rejectPayment(prisma, row.id, status, cardMask);
        return "REJECTED";
    }
    if (status && status !== row.bankStatus) await prisma.bankPayment.update({ where: { id: row.id }, data: { bankStatus: status } });
    return "PENDING";
}

export async function syncBankOrder(prisma: PrismaClient, bankOrderId: string) {
    return applyBankReceipt(prisma, await getBogReceipt(bankOrderId));
}

// callback: ბანკი შეიძლება შეგვატყობინოს მანამ, სანამ ქვითარში სტატუსი "completed" გახდება.
// ასეთ დროს ცოტა ხანს ველოდებით და ისევ ვამოწმებთ, რომ გეგმა cron-ის მოლოდინის გარეშე ჩაირთოს.
export async function confirmBankOrder(prisma: PrismaClient, bankOrderId: string) {
    let status = await syncBankOrder(prisma, bankOrderId);
    for (const delay of CALLBACK_RECHECK_MS) {
        if (status !== "PENDING") return status;
        await new Promise(resolve => setTimeout(resolve, delay));
        status = await syncBankOrder(prisma, bankOrderId);
    }
    if (status === "PENDING") {
        const row = await prisma.bankPayment.findUnique({ where: { bankOrderId }, select: { bankStatus: true } });
        console.error("BOG callback left payment pending", row?.bankStatus ?? "no-status");
    }
    return status;
}

async function completePayment(prisma: PrismaClient, id: string, cardMask: string | null) {
    // claimed: ეს გამოძახება ამუშავებს (არა პარალელური callback/cron), მხოლოდ მაშინ ვაგზავნით push-ს.
    let claimedHere = false;
    const replacedCard = await prisma.$transaction(async tx => {
        const row = await tx.bankPayment.findUniqueOrThrow({ where: { id } });
        if (row.kind === "SMS_PACK" && row.businessId && row.smsCount) {
            const businessId = row.businessId;
            await tx.$queryRaw`SELECT id FROM "Business" WHERE id = ${businessId} FOR UPDATE`;
            const claimed = await tx.bankPayment.updateMany({ where: { id, status: "PENDING" }, data: { status: "COMPLETED", bankStatus: "completed", completedAt: new Date(), cardMask } });
            if (!claimed.count) return null;
            claimedHere = true;
            const before = await tx.business.findUniqueOrThrow({ where: { id: businessId }, select: { smsBalance: true } });
            await tx.smsPackPurchase.create({
                data: { businessId, count: row.smsCount, price: row.amount, note: `ბარათით · საქართველოს ბანკი${cardMask ? ` · ${cardMask}` : ""}`, createdById: null },
            });
            const after = await tx.business.update({ where: { id: businessId }, data: { smsBalance: { increment: row.smsCount } }, select: { smsBalance: true } });
            await tx.adminAuditLog.create({
                data: {
                    adminId: null, action: "sms-pack", targetType: "BUSINESS", targetId: businessId,
                    before: { balance: before.smsBalance }, after: { balance: after.smsBalance, count: row.smsCount, price: Number(row.amount), attemptId: id },
                },
            });
            return null;
        }
        if (!row.businessId || !isPaidTier(row.plan)) {
            const done = await tx.bankPayment.updateMany({ where: { id, status: "PENDING" }, data: { status: "COMPLETED", bankStatus: "completed", completedAt: new Date(), cardMask } });
            claimedHere = done.count > 0;
            return null;
        }
        const businessId = row.businessId;
        await tx.$queryRaw`SELECT id FROM "Business" WHERE id = ${businessId} FOR UPDATE`;
        // სხვა პროცესმა (callback/cron) უკვე დაამუშავა.
        const claimed = await tx.bankPayment.updateMany({ where: { id, status: "PENDING" }, data: { status: "COMPLETED", bankStatus: "completed", completedAt: new Date(), cardMask } });
        if (!claimed.count) return null;
        claimedHere = true;
        const now = new Date();
        const plan = row.plan as PaidTier;
        const months = INTERVAL_MONTHS[row.interval];
        const business = await tx.business.findUniqueOrThrow({
            where: { id: businessId },
            select: { name: true, subscription: { select: { plan: true, status: true, expiresAt: true, bankCardOrderId: true } } },
        });
        const before = business.subscription;
        let start = now, end: Date;
        if (row.kind === "RENEWAL" && before?.expiresAt && before.expiresAt.getTime() > now.getTime() - 7 * DAY) {
            // განახლება ძველი ვადიდან გრძელდება, რომ გადახდის დღე არ გადაიწიოს.
            start = before.expiresAt;
            end = addBillingMonths(start, months);
            if (end <= now) { start = now; end = addBillingMonths(now, months); }
        } else {
            end = new Date(addBillingMonths(now, months).getTime() + row.bonusDays * DAY);
        }
        const payment = await tx.subscriptionPayment.create({
            data: {
                businessId, businessName: business.name, plan, amount: row.amount, method: "CARD", months, paidAt: now,
                periodStart: start, periodEnd: end, note: `საქართველოს ბანკი${cardMask ? ` · ${cardMask}` : ""}`, createdById: null,
            },
            select: { id: true },
        });
        await tx.bankPayment.update({ where: { id }, data: { subscriptionPaymentId: payment.id } });
        const card = row.kind === "CHECKOUT" ? { bankCardOrderId: row.bankOrderId, bankCardAmount: row.amount, bankCardMask: cardMask } : {};
        const after = await tx.subscription.upsert({
            where: { businessId },
            create: { businessId, plan, billingInterval: row.interval, status: "ACTIVE", startedAt: now, expiresAt: end, currentPeriodStart: start, ...card },
            update: { plan, billingInterval: row.interval, status: "ACTIVE", expiresAt: end, currentPeriodStart: start, canceledAt: null, cancelAtPeriodEnd: false, ...card },
            select: { plan: true, status: true, expiresAt: true },
        });
        await tx.adminAuditLog.create({
            data: {
                adminId: null, action: "payment-bank", targetType: "BUSINESS", targetId: businessId,
                before: before ? { plan: before.plan, status: before.status, expiresAt: before.expiresAt?.toISOString() ?? null } : undefined,
                after: { plan: after.plan, status: after.status, expiresAt: after.expiresAt?.toISOString() ?? null, paymentId: payment.id, amount: row.amount.toFixed(2), kind: row.kind, interval: row.interval },
            },
        });
        await applyPlanMode(tx, businessId, plan);
        await enforceTeamLimits(tx, businessId);
        await notifyPaymentConfirmed(tx, { businessId, plan, paymentId: payment.id, now });
        // ახალი ბარათი ძველს ცვლის: ძველს ბანკშიც ვშლით.
        return row.kind === "CHECKOUT" && before?.bankCardOrderId && before.bankCardOrderId !== row.bankOrderId ? before.bankCardOrderId : null;
    }, TX_OPTIONS);
    const row = await prisma.bankPayment.findUnique({ where: { id }, select: { businessId: true, kind: true, plan: true, amount: true, interval: true, smsCount: true, business: { select: { name: true } } } });
    if (row?.businessId && row.kind !== "SMS_PACK") void queueNoticeChannels(row.businessId);
    // ადმინს: ყოველი წარმატებული ბარათით გადახდა.
    if (row && claimedHere) await sendAdminPush(prisma, {
        title: row.kind === "RENEWAL" ? "გადახდა: ავტოგანახლება" : row.kind === "SMS_PACK" ? "SMS პაკეტი ბარათით" : "ახალი გადახდა ბარათით",
        body: row.kind === "SMS_PACK"
            ? `${row.business?.name ?? "ბიზნესი"} · ${row.smsCount ?? 0} SMS · ${row.amount.toFixed(2)} ₾`
            : `${row.business?.name ?? "ბიზნესი"} · ${PLAN_LABELS[row.plan as PaidTier] ?? row.plan} ${INTERVAL_LABELS[row.interval]} · ${row.amount.toFixed(2)} ₾`,
        url: row.businessId ? `/admin/businesses/${row.businessId}` : "/admin/payments?view=bank", tag: `bank-${id}`,
    });
    if (replacedCard) await deleteSavedCard(replacedCard).catch(() => console.error("BOG old card delete failed"));
}

async function rejectPayment(prisma: PrismaClient, id: string, bankStatus: string, cardMask: string | null) {
    const claimedHere = await prisma.$transaction(async tx => {
        const claimed = await tx.bankPayment.updateMany({ where: { id, status: "PENDING" }, data: { status: "REJECTED", bankStatus, completedAt: new Date(), cardMask } });
        if (!claimed.count) return false;
        const row = await tx.bankPayment.findUniqueOrThrow({ where: { id } });
        // ხელით გადახდის უარს მომხმარებელი გვერდზე ხედავს; ავტოგანახლების უარზე ვატყობინებთ (ერთხელ თითო ვადაზე).
        if (row.kind === "RENEWAL" && row.businessId) {
            await notifyPaymentFailed(tx, { businessId: row.businessId, attemptId: `${row.businessId}:${row.renewsExpiresAt?.toISOString() ?? id}`, plan: PLAN_LABELS[row.plan as PaidTier] ?? row.plan });
        }
        return true;
    }, TX_OPTIONS);
    if (!claimedHere) return;
    const row = await prisma.bankPayment.findUnique({ where: { id }, select: { businessId: true, kind: true, plan: true, amount: true, renewsExpiresAt: true, business: { select: { name: true } } } });
    if (row?.kind === "RENEWAL" && row.businessId) {
        void queueNoticeChannels(row.businessId);
        // ადმინს: ავტოგანახლება ჩავარდა (ერთ ვადაზე მაქსიმუმ 3 მცდელობა, ბოლოს მფლობელი ხელით იხდის).
        const attempts = await prisma.bankPayment.count({ where: { businessId: row.businessId, kind: "RENEWAL", renewsExpiresAt: row.renewsExpiresAt } });
        await sendAdminPush(prisma, {
            title: "ავტოგანახლება ჩავარდა",
            body: `${row.business?.name ?? "ბიზნესი"} · ${PLAN_LABELS[row.plan as PaidTier] ?? row.plan} · ${row.amount.toFixed(2)} ₾ · მცდელობა ${attempts}/${RENEWAL_ATTEMPTS_AT.length}`,
            url: `/admin/businesses/${row.businessId}`, tag: `renewal-${row.businessId}`,
        });
    }
}

// დაბრუნების გვერდისთვის: მომხმარებელს ვაჩვენებთ მხოლოდ საკუთარი ბიზნესის გადახდას.
export async function readCheckoutResult(prisma: PrismaClient, businessId: string, id: string) {
    const row = await prisma.bankPayment.findFirst({ where: { id, businessId }, select: { id: true, kind: true, status: true, bankOrderId: true, plan: true, amount: true, smsCount: true } });
    if (!row) return null;
    let status = row.status;
    if (status === "PENDING" && row.bankOrderId && bogConfigured()) {
        status = await syncBankOrder(prisma, row.bankOrderId).catch(error => {
            console.error("BOG return page sync failed", error instanceof BogError ? `${error.message} ${error.status}` : error instanceof Error ? error.name : "UnknownError");
            return "PENDING" as const;
        }) as typeof status;
    }
    return { kind: row.kind, status, plan: row.plan, amount: row.amount.toFixed(2), smsCount: row.smsCount };
}

// 5-წუთიანი cron: პასუხგაუცემელი გადახდების სტატუსს ბანკს ვეკითხებით (callback შეიძლება დაიკარგოს ან ადრე მოვიდეს).
// დაბრუნების მოთხოვნილ გადახდებსაც ვამოწმებთ, რომ ადმინ პანელში საბოლოო პასუხი ჩანდეს.
export async function syncPendingBankPayments(prisma: PrismaClient, now = new Date()) {
    if (!bogConfigured()) return 0;
    let synced = 0;
    const [pending, refunds] = await Promise.all([
        prisma.bankPayment.findMany({
            where: { status: "PENDING", bankOrderId: { not: null }, createdAt: { lt: new Date(now.getTime() - POLL_AFTER_MS), gt: new Date(now.getTime() - 2 * DAY) } },
            select: { bankOrderId: true }, take: 100,
        }),
        prisma.bankPayment.findMany({
            where: { status: "COMPLETED", bankStatus: "refund_requested", bankOrderId: { not: null }, refundedAt: { gt: new Date(now.getTime() - 14 * DAY) } },
            select: { bankOrderId: true }, take: 50,
        }),
    ]);
    for (const row of pending) {
        try { if (await syncBankOrder(prisma, row.bankOrderId!) !== "PENDING") synced++; }
        catch { console.error("BOG receipt sync failed"); }
    }
    for (const row of refunds) {
        try { await syncBankOrder(prisma, row.bankOrderId!); }
        catch { console.error("BOG refund sync failed"); }
    }
    return synced;
}

// საათობრივი cron: ვადაზე მისული გეგმების ჩამოჭრა შენახული ბარათიდან და დაკარგული პასუხების გადამოწმება.
export async function runBankRenewals(prisma: PrismaClient, now = new Date()) {
    if (!bogConfigured()) return { charged: 0, synced: 0 };
    const synced = await syncPendingBankPayments(prisma, now);

    let charged = 0;
    const due = await prisma.subscription.findMany({
        where: {
            plan: { in: ["START", "BUSINESS", "PRO"] }, status: { in: ["ACTIVE", "PAST_DUE"] }, cancelAtPeriodEnd: false,
            bankCardOrderId: { not: null },
            expiresAt: { lte: new Date(now.getTime() - RENEWAL_ATTEMPTS_AT[0]), gt: new Date(now.getTime() - 4 * DAY) },
        },
        select: { businessId: true, plan: true, billingInterval: true, expiresAt: true, bankCardOrderId: true, bankCardAmount: true },
        take: 200,
    });
    for (const sub of due) {
        try { if (await renewOne(prisma, sub, now)) charged++; }
        catch { console.error("BOG renewal failed"); }
    }
    return { charged, synced };
}

type DueSubscription = { businessId: string; plan: string; billingInterval: BillingInterval; expiresAt: Date | null; bankCardOrderId: string | null; bankCardAmount: Prisma.Decimal | null };

async function renewOne(prisma: PrismaClient, sub: DueSubscription, now: Date) {
    if (!sub.expiresAt || !sub.bankCardOrderId || !sub.bankCardAmount || !isPaidTier(sub.plan)) return false;
    const attempts = await prisma.bankPayment.findMany({
        where: { businessId: sub.businessId, kind: "RENEWAL", renewsExpiresAt: sub.expiresAt },
        select: { status: true },
    });
    if (attempts.some(attempt => attempt.status !== "REJECTED")) return false;
    const next = RENEWAL_ATTEMPTS_AT[attempts.length];
    if (next === undefined || now.getTime() < sub.expiresAt.getTime() + next) return false;

    // ბანკი შენახულ ბარათზე პირველი გადახდის თანხას ჩამოჭრის. თუ ფასი შეიცვალა (მაგ. დაბალ გეგმაზე გადასვლა),
    // ავტომატურად აღარ ვიხდით: მფლობელი ერთხელ ხელით იხდის და ბარათი ახალ თანხაზე ინახება.
    const owner = await prisma.businessMembership.findFirst({
        where: { businessId: sub.businessId, role: "OWNER", status: "ACTIVE" }, orderBy: { createdAt: "asc" }, select: { userId: true },
    });
    // წლიურზე ბარათი წლიური თანხით არის შენახული (10 თვის ფასი).
    const price = owner ? periodPrice((await priceForBusiness(prisma, owner.userId, sub.businessId))[sub.plan].price, sub.billingInterval) : null;
    if (price === null || Math.abs(price - Number(sub.bankCardAmount)) > 0.009) {
        if (now >= sub.expiresAt) {
            const created = await notifyOwners(prisma, {
                businessId: sub.businessId, kind: "PAYMENT_FAILED", key: `card-amount:${sub.businessId}:${sub.expiresAt.toISOString()}`,
                title: "გეგმის განახლება ხელით გადახდას საჭიროებს",
                body: `${PLAN_ADJECTIVES[sub.plan]} გეგმის ${INTERVAL_ADJECTIVES[sub.billingInterval]} გადახდის თანხა შეიცვალა, ამიტომ შენახული ბარათიდან ავტომატურად ვერ ჩამოიჭრება. გადაიხადეთ ერთხელ ბარათით და შემდეგ ისევ ავტომატურად განახლდება.`,
                actionLabel: "გადახდა", actionUrl: `/dashboard/plans/checkout?plan=${sub.plan.toLowerCase()}${sub.billingInterval === "YEARLY" ? "&period=yearly" : ""}`,
            });
            if (created) void queueNoticeChannels(sub.businessId);
        }
        return false;
    }

    const business = await prisma.business.findUnique({ where: { id: sub.businessId }, select: { id: true } });
    if (!business) return false;
    const row = await prisma.bankPayment.create({
        data: {
            businessId: sub.businessId, kind: "RENEWAL", plan: sub.plan, interval: sub.billingInterval, amount: sub.bankCardAmount,
            parentOrderId: sub.bankCardOrderId, renewsExpiresAt: sub.expiresAt,
        },
        select: { id: true },
    });
    try {
        const orderId = await chargeSavedCard(sub.bankCardOrderId, row.id, randomUUID());
        await prisma.bankPayment.update({ where: { id: row.id }, data: { bankOrderId: orderId } });
    } catch (error) {
        console.error("BOG renewal charge failed", error instanceof BogError ? `${error.message} ${error.status}` : "UnknownError");
        await rejectPayment(prisma, row.id, "request_failed", null);
        return false;
    }
    return true;
}
