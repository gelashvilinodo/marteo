import type { ReactNode } from "react";
import { Icon } from "@iconify/react";

export type ShopSettingsSection = { id: string; title: string; text: string; icon: string };

// marteoShop-ის ქვეგვერდის ჩონჩხი: სათაური და განყოფილებების ბარათები. ველები შემდეგ ეტაპზე ჩაჯდება.
export default function ShopSettingsSections({ title, text, sections = [], children }: { title: string; text: string; sections?: ShopSettingsSection[]; children?: ReactNode }) {
    return <main className="min-w-0 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto min-w-0 max-w-3xl space-y-5">
            <div>
                <p className="text-sm font-medium text-accent">marteoShop</p>
                <h1 className="mt-0.5 text-2xl font-semibold text-text-primary">{title}</h1>
                <p className="mt-1 text-sm text-text-secondary">{text}</p>
            </div>
            {children}
            {sections.map(section => <section key={section.id} aria-labelledby={`shop-section-${section.id}`} className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
                <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent"><Icon icon={section.icon} className="h-5 w-5" /></span>
                    <div className="min-w-0">
                        <h2 id={`shop-section-${section.id}`} className="text-base font-semibold text-text-primary">{section.title}</h2>
                        <p className="mt-0.5 text-sm text-text-secondary">{section.text}</p>
                    </div>
                </div>
            </section>)}
        </div>
    </main>;
}
