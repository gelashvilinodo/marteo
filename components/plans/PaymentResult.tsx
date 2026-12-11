import Link from "next/link";
import { Icon } from "@/components/shared/Icon";

import { PLAN_ADJECTIVES, isPaidTier } from "@/lib/subscription/plans";

// ბანკის გვერდიდან დაბრუნების შემდეგ: გადახდის შედეგი პაკეტის გვერდის თავში.
export default function PaymentResult({ status, plan, amount }: { status: string; plan: string; amount: string }) {
    const name = isPaidTier(plan) ? `${PLAN_ADJECTIVES[plan]} გეგმა` : "გეგმა";
    if (status === "COMPLETED") return (
        <p role="status" className="flex items-start gap-3 rounded-2xl border border-success/30 bg-success/10 p-4 text-sm leading-6 text-text-primary">
            <Icon icon="solar:check-circle-bold-duotone" className="mt-0.5 h-6 w-6 shrink-0 text-success" aria-hidden="true" />
            <span><b className="font-semibold">გადახდა შესრულდა ({amount} ₾).</b> {name} ჩაირთო. მადლობა, რომ MARTEO-ს ირჩევთ!</span>
        </p>
    );
    if (status === "REJECTED") return (
        <div role="alert" className="flex flex-wrap items-start gap-3 rounded-2xl border border-danger/30 bg-danger/10 p-4 text-sm leading-6 text-text-primary">
            <Icon icon="solar:danger-circle-bold-duotone" className="mt-0.5 h-6 w-6 shrink-0 text-danger" aria-hidden="true" />
            <span className="min-w-0 flex-1"><b className="font-semibold">გადახდა ვერ შესრულდა.</b> თანხა არ ჩამოჭრილა. შეამოწმეთ ბარათის ნაშთი ან სცადეთ სხვა ბარათი.</span>
            {isPaidTier(plan) && <Link href={`/dashboard/plans/checkout?plan=${plan.toLowerCase()}`} className="inline-flex min-h-10 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover">ხელახლა ცდა</Link>}
        </div>
    );
    // Apple Pay / Google Pay + ბარათის შენახვა ბანკში ~15 წუთი "მუშავდება" (თანხა მაშინვე ჩამოიჭრება).
    // ვაფრთხილებთ, რომ მომხმარებელმა ლოდინისას ხელახლა არ გადაიხადოს.
    return (
        <div role="status" className="flex items-start gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm leading-6 text-text-primary">
            <Icon icon="solar:clock-circle-bold-duotone" className="mt-0.5 h-6 w-6 shrink-0 text-warning" aria-hidden="true" />
            <span className="min-w-0 flex-1">
                <b className="block font-semibold">გადახდა მუშავდება. {isPaidTier(plan) ? `${PLAN_ADJECTIVES[plan]} გეგმის` : "გეგმის"} ჩართვას შეიძლება დაახლოებით 15 წუთი დასჭირდეს.</b>
                <span className="mt-1 block">ბანკის დადასტურებისთანავე გეგმა ავტომატურად ჩაირთვება. ბარათით გადახდისას ეს ჩვეულებრივ რამდენიმე წამს გრძელდება, Apple Pay-ით ან Google Pay-ით კი შეიძლება დაახლოებით 15 წუთი დასჭირდეს.</span>
                <span className="mt-1 block font-medium">ხელახლა გადახდა საჭირო არ არის. შეგიძლიათ განაგრძოთ მუშაობა, ეს გვერდი თავად განახლდება.</span>
            </span>
        </div>
    );
}
