import { deliverScheduledOrderReminders } from "@/lib/orders/scheduled-order-reminders";
import { createPrismaClient } from "@/lib/prisma";
import { isCronRequest } from "@/lib/security/cron-auth";

export const dynamic = "force-dynamic";

// დღეში ერთხელ (worker.mjs, 10:00 თბილისით): დაგეგმილი გაგზავნის შეხსენებები.
// მომხმარებლისთვის მიუწვდომელია: მხოლოდ CRON_SECRET-ით.
export async function POST(request: Request) {
    if (!isCronRequest(request)) return Response.json({ success: false }, { status: 401 });
    const prisma = createPrismaClient();
    try {
        return Response.json({ success: true, sent: await deliverScheduledOrderReminders(prisma) });
    } catch (error) {
        console.error("Scheduled order reminders failed", error instanceof Error ? error.name : "UnknownError");
        return Response.json({ success: false }, { status: 500 });
    } finally {
        await prisma.$disconnect();
    }
}
