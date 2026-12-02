import Image from "next/image";
import Link from "next/link";

import { requireDashboardSection } from "@/lib/business/access";
import { PARTNERS } from "@/lib/partners";
import { Icon } from "@/components/shared/Icon";

import { protection, refundSteps, terms } from "./content";

export const metadata = { title: "მართეოს შესახებ - MARTEO" };

function SectionTitle({ id, icon, children }: { id: string; icon: string; children: React.ReactNode }) {
    return (
        <h2 id={id} className="flex items-center gap-2 text-lg font-bold text-text-primary">
            <Icon icon={icon} className="h-6 w-6 shrink-0 text-accent" aria-hidden="true" />
            {children}
        </h2>
    );
}

function MoreLink({ href, children }: { href: string; children: React.ReactNode }) {
    return (
        <Link
            href={href}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-1 text-sm font-semibold text-accent hover:underline"
        >
            {children}
            <Icon icon="solar:arrow-right-linear" className="h-4 w-4" aria-hidden="true" />
        </Link>
    );
}

export default async function InfoPage() {
    await requireDashboardSection("/dashboard/info");

    return (
        <main className="min-w-0 p-4 sm:p-6 lg:p-8">
            <div className="mx-auto w-full max-w-5xl space-y-5">
                <section
                    aria-labelledby="info-title"
                    className="landing-hero relative isolate overflow-hidden rounded-3xl px-5 py-8 text-white sm:px-8 sm:py-10"
                >
                    <div aria-hidden="true" className="landing-hero-backdrop">
                        <span className="landing-hero-glow landing-hero-glow-1" />
                        <span className="landing-hero-glow landing-hero-glow-2" />
                    </div>
                    <p className="text-xs font-semibold tracking-wider text-accent uppercase">მართეოს შესახებ</p>
                    <h1 id="info-title" className="mt-2 max-w-2xl text-2xl leading-snug font-bold text-balance sm:text-3xl">
                        ბიზნესის მართვა მარტივად - ქართულ ბიზნესზე მორგებული
                    </h1>
                    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/75 sm:text-[15px]">
                        მართეო მწარმოებლებისა და სელერების პლატფორმაა: შეკვეთები, მარაგი, შესყიდვები, წარმოება და
                        ხარჯები ერთ სივრცეში. შექმნილია საქართველოში, 2026 წელს. მომსახურებას აწვდის ინდივიდუალური
                        მეწარმე თამარი თევზაძე.
                    </p>
                    <Link
                        href="/about"
                        className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-white/10 px-4 text-sm font-semibold text-white ring-1 ring-white/20 transition-colors hover:bg-white/20"
                    >
                        ჩვენი ისტორია
                        <Icon icon="solar:arrow-right-linear" className="h-4 w-4" aria-hidden="true" />
                    </Link>
                </section>

                <section aria-labelledby="info-partners" className="rounded-3xl border border-border bg-surface p-5 sm:p-6">
                    <div className="flex flex-wrap items-end justify-between gap-2">
                        <div>
                            <SectionTitle id="info-partners" icon="solar:hand-shake-bold-duotone">პარტნიორები</SectionTitle>
                            <p className="mt-1 text-sm text-text-secondary">კომპანიები, რომლებთანაც ერთად ვქმნით და ვავითარებთ მართეოს.</p>
                        </div>
                        <MoreLink href="/partners">ყველა პარტნიორი</MoreLink>
                    </div>

                    <ul className="mt-5 grid gap-4 md:grid-cols-3">
                        {PARTNERS.map(partner => (
                            <li key={partner.id} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-background">
                                <div className={`relative flex h-32 items-center justify-center overflow-hidden px-8 ${partner.logoBackground}`}>
                                    {partner.logoFill ? (
                                        <Image src={partner.logo.src} alt={partner.name} fill sizes="(min-width: 768px) 320px, 100vw" className="object-cover" />
                                    ) : (
                                        <Image
                                            src={partner.logo.src}
                                            alt={partner.name}
                                            width={partner.logo.width}
                                            height={partner.logo.height}
                                            className="h-auto max-h-20 w-full max-w-48 object-contain"
                                        />
                                    )}
                                </div>
                                <div className="flex flex-1 flex-col p-4">
                                    <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-accent/10 px-2.5 py-1 text-xs font-semibold text-accent">
                                        <Icon icon={partner.roleIcon} className="h-4 w-4" aria-hidden="true" />
                                        {partner.role}
                                    </span>
                                    <h3 className="mt-3 text-base font-bold text-text-primary">{partner.name}</h3>
                                    <p className="mt-1 flex-1 text-sm leading-relaxed text-text-secondary">{partner.description}</p>
                                    <a
                                        href={partner.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-text-primary transition-colors hover:border-accent/40 hover:text-accent"
                                    >
                                        ეწვიეთ {partner.name}-ს
                                        <Icon icon="solar:arrow-right-up-linear" className="h-4 w-4" aria-hidden="true" />
                                    </a>
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>

                <section aria-labelledby="info-privacy" className="rounded-3xl border border-border bg-surface p-5 sm:p-6">
                    <SectionTitle id="info-privacy" icon="solar:shield-check-bold-duotone">თქვენი მონაცემების დაცვა</SectionTitle>
                    <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                        {protection.map(item => (
                            <li key={item.title} className="flex gap-3 rounded-2xl bg-background p-4">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                                    <Icon icon={item.icon} className="h-6 w-6" aria-hidden="true" />
                                </span>
                                <div>
                                    <h3 className="text-sm font-semibold text-text-primary">{item.title}</h3>
                                    <p className="mt-1 text-sm leading-relaxed text-text-secondary">{item.text}</p>
                                </div>
                            </li>
                        ))}
                    </ul>
                    <div className="mt-3 flex flex-wrap gap-x-5">
                        <MoreLink href="/privacy">კონფიდენციალურობის პოლიტიკა</MoreLink>
                        <MoreLink href="/security">უსაფრთხოება</MoreLink>
                        <MoreLink href="/cookies">ქუქი-ფაილები</MoreLink>
                    </div>
                </section>

                <section aria-labelledby="info-terms" className="rounded-3xl border border-border bg-surface p-5 sm:p-6">
                    <SectionTitle id="info-terms" icon="solar:document-bold-duotone">მთავარი პირობები</SectionTitle>

                    <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                        <ul className="space-y-3">
                            {terms.map(item => (
                                <li key={item.text} className="flex items-start gap-3 text-sm leading-relaxed text-text-secondary">
                                    <Icon icon={item.icon} className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                                    {item.text}
                                </li>
                            ))}
                        </ul>

                        <div className="rounded-2xl bg-background p-4">
                            <h3 className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                                <Icon icon="solar:wallet-money-bold-duotone" className="h-5 w-5 text-accent" aria-hidden="true" />
                                თანხის დაბრუნება
                            </h3>
                            <p className="mt-1 text-sm leading-relaxed text-text-secondary">
                                ნებისმიერ გადახდაზე, ავტომატურ ჩამოჭრაზეც, თუ დაბრუნებას მოითხოვთ:
                            </p>
                            <ol className="mt-3 divide-y divide-border rounded-xl border border-border bg-surface">
                                {refundSteps.map(step => (
                                    <li key={step.when} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 px-3 py-2.5 text-sm">
                                        <span className="text-text-primary">{step.when}</span>
                                        <span className={`font-semibold ${step.tone}`}>{step.result}</span>
                                    </li>
                                ))}
                            </ol>
                            <p className="mt-3 text-xs leading-relaxed text-text-secondary">
                                მოთხოვნა მოგვწერეთ დახმარების ჩატში. გამოწერის გაუქმება თანხას ავტომატურად არ აბრუნებს.
                                თანხას ასევე ვაბრუნებთ, თუ ტექნიკური შეცდომით ჩამოგეჭრათ (მაგალითად, ორჯერ).
                            </p>
                        </div>
                    </div>

                    <div className="mt-3">
                        <MoreLink href="/terms">მომსახურების სრული პირობები</MoreLink>
                    </div>
                </section>

                <section
                    aria-labelledby="info-help"
                    className="flex flex-col gap-4 rounded-3xl border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
                >
                    <div className="flex items-start gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                            <Icon icon="solar:chat-round-dots-bold-duotone" className="h-6 w-6" aria-hidden="true" />
                        </span>
                        <div>
                            <h2 id="info-help" className="text-base font-bold text-text-primary">კითხვა გაქვთ?</h2>
                            <p className="mt-1 text-sm text-text-secondary">მოგვწერეთ დახმარების ჩატში - გიპასუხებთ რაც შეიძლება მალე.</p>
                        </div>
                    </div>
                    <Link
                        href="/dashboard/help"
                        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
                    >
                        დახმარება
                        <Icon icon="solar:arrow-right-linear" className="h-4 w-4" aria-hidden="true" />
                    </Link>
                </section>
            </div>
        </main>
    );
}
