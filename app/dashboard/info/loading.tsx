import type { ReactNode } from "react";

import { SkeletonText as Text } from "@/components/plans/LoadingSkeleton";
import { PARTNERS } from "@/lib/partners";

import { protection, refundSteps, terms } from "./content";

// გვერდის ზუსტი ასლი: იგივე ბადე, დაშორებები და ტექსტები, რომ ქართული სტრიქონები
// ერთნაირად გადავიდეს და ჩატვირთვისას არაფერი გადახტეს - ტელეფონიდან დიდ ეკრანამდე.
function Box({ className = "" }: { className?: string }) {
    return <span className={`block shrink-0 rounded-xl bg-text-secondary/10 ${className}`} />;
}

function HeroText({ children }: { children: ReactNode }) {
    return <span className="rounded bg-white/10 text-transparent select-none [box-decoration-break:clone]">{children}</span>;
}

function SectionTitle({ children }: { children: ReactNode }) {
    return (
        <h2 className="flex items-center gap-2 text-lg font-bold">
            <Box className="h-6 w-6 rounded-md" />
            <Text>{children}</Text>
        </h2>
    );
}

function MoreLink({ children }: { children: ReactNode }) {
    return (
        <span className="inline-flex min-h-11 items-center gap-1.5 px-1 text-sm font-semibold">
            <Text>{children}</Text>
            <Box className="h-4 w-4 rounded" />
        </span>
    );
}

export default function InfoLoading() {
    return (
        <main className="min-w-0 p-4 sm:p-6 lg:p-8" aria-busy="true" aria-label="იტვირთება">
            <span role="status" className="sr-only">იტვირთება…</span>
            <div aria-hidden="true" inert className="mx-auto w-full max-w-5xl space-y-5 motion-safe:animate-pulse">
                <section className="landing-hero relative isolate overflow-hidden rounded-3xl px-5 py-8 sm:px-8 sm:py-10">
                    <p className="text-xs font-semibold uppercase"><HeroText>მართეოს შესახებ</HeroText></p>
                    <h1 className="mt-2 max-w-2xl text-2xl leading-snug font-bold text-balance sm:text-3xl">
                        <HeroText>ბიზნესის მართვა მარტივად - ქართულ ბიზნესზე მორგებული</HeroText>
                    </h1>
                    <p className="mt-3 max-w-2xl text-sm leading-relaxed sm:text-[15px]">
                        <HeroText>
                            მართეო მწარმოებლებისა და სელერების პლატფორმაა: შეკვეთები, მარაგი, შესყიდვები, წარმოება და
                            ხარჯები ერთ სივრცეში. შექმნილია საქართველოში, 2026 წელს. მომსახურებას აწვდის ინდივიდუალური
                            მეწარმე თამარი თევზაძე.
                        </HeroText>
                    </p>
                    <span className="mt-5 block h-11 w-44 rounded-xl bg-white/10" />
                </section>

                <section className="rounded-3xl border border-border bg-surface p-5 sm:p-6">
                    <div className="flex flex-wrap items-end justify-between gap-2">
                        <div>
                            <SectionTitle>პარტნიორები</SectionTitle>
                            <p className="mt-1 text-sm"><Text>კომპანიები, რომლებთანაც ერთად ვქმნით და ვავითარებთ მართეოს.</Text></p>
                        </div>
                        <MoreLink>ყველა პარტნიორი</MoreLink>
                    </div>

                    <ul className="mt-5 grid gap-4 md:grid-cols-3">
                        {PARTNERS.map(partner => (
                            <li key={partner.id} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-background">
                                <span className="block h-32 bg-text-secondary/10" />
                                <div className="flex flex-1 flex-col p-4">
                                    <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-text-secondary/10 px-2.5 py-1 text-xs font-semibold text-transparent">
                                        <span className="h-4 w-4" />
                                        {partner.role}
                                    </span>
                                    <h3 className="mt-3 text-base font-bold"><Text>{partner.name}</Text></h3>
                                    <p className="mt-1 flex-1 text-sm leading-relaxed"><Text>{partner.description}</Text></p>
                                    <Box className="mt-4 h-11 w-full" />
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>

                <section className="rounded-3xl border border-border bg-surface p-5 sm:p-6">
                    <SectionTitle>თქვენი მონაცემების დაცვა</SectionTitle>
                    <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                        {protection.map(item => (
                            <li key={item.title} className="flex gap-3 rounded-2xl bg-background p-4">
                                <Box className="h-10 w-10" />
                                <div>
                                    <h3 className="text-sm font-semibold"><Text>{item.title}</Text></h3>
                                    <p className="mt-1 text-sm leading-relaxed"><Text>{item.text}</Text></p>
                                </div>
                            </li>
                        ))}
                    </ul>
                    <div className="mt-3 flex flex-wrap gap-x-5">
                        <MoreLink>კონფიდენციალურობის პოლიტიკა</MoreLink>
                        <MoreLink>უსაფრთხოება</MoreLink>
                        <MoreLink>ქუქი-ფაილები</MoreLink>
                    </div>
                </section>

                <section className="rounded-3xl border border-border bg-surface p-5 sm:p-6">
                    <SectionTitle>მთავარი პირობები</SectionTitle>
                    <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                        <ul className="space-y-3">
                            {terms.map(item => (
                                <li key={item.text} className="flex items-start gap-3 text-sm leading-relaxed">
                                    <Box className="mt-0.5 h-5 w-5 rounded-md" />
                                    <span><Text>{item.text}</Text></span>
                                </li>
                            ))}
                        </ul>

                        <div className="rounded-2xl bg-background p-4">
                            <h3 className="flex items-center gap-2 text-sm font-semibold">
                                <Box className="h-5 w-5 rounded-md" />
                                <Text>თანხის დაბრუნება</Text>
                            </h3>
                            <p className="mt-1 text-sm leading-relaxed"><Text>ნებისმიერ გადახდაზე, ავტომატურ ჩამოჭრაზეც, თუ დაბრუნებას მოითხოვთ:</Text></p>
                            <ol className="mt-3 divide-y divide-border rounded-xl border border-border bg-surface">
                                {refundSteps.map(step => (
                                    <li key={step.when} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 px-3 py-2.5 text-sm">
                                        <Text>{step.when}</Text>
                                        <Text className="font-semibold">{step.result}</Text>
                                    </li>
                                ))}
                            </ol>
                            <p className="mt-3 text-xs leading-relaxed">
                                <Text>
                                    მოთხოვნა მოგვწერეთ დახმარების ჩატში. გამოწერის გაუქმება თანხას ავტომატურად არ აბრუნებს.
                                    თანხას ასევე ვაბრუნებთ, თუ ტექნიკური შეცდომით ჩამოგეჭრათ (მაგალითად, ორჯერ).
                                </Text>
                            </p>
                        </div>
                    </div>
                    <div className="mt-3">
                        <MoreLink>მომსახურების სრული პირობები</MoreLink>
                    </div>
                </section>

                <section className="flex flex-col gap-4 rounded-3xl border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                    <div className="flex items-start gap-3">
                        <Box className="h-11 w-11" />
                        <div>
                            <h2 className="text-base font-bold"><Text>კითხვა გაქვთ?</Text></h2>
                            <p className="mt-1 text-sm"><Text>მოგვწერეთ დახმარების ჩატში - გიპასუხებთ რაც შეიძლება მალე.</Text></p>
                        </div>
                    </div>
                    <Box className="h-11 w-full sm:w-36" />
                </section>
            </div>
        </main>
    );
}
