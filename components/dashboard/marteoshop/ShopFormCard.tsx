import type { ReactNode } from "react";
import { Icon } from "@iconify/react";

// marteoShop-ის ფორმების ბარათი (პროფილი, გაყიდვის მონაცემები): ხატულა, სათაური, მოკლე ახსნა და ველები.
export default function ShopFormCard({ id, icon, title, text, children }: { id: string; icon: string; title: string; text: string; children: ReactNode }) {
    return <section aria-labelledby={`shop-form-${id}`} className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <div className="mb-4 flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent"><Icon icon={icon} className="h-5 w-5" aria-hidden="true" /></span>
            <div className="min-w-0">
                <h2 id={`shop-form-${id}`} className="text-base font-semibold text-text-primary">{title}</h2>
                <p className="mt-0.5 text-sm text-text-secondary">{text}</p>
            </div>
        </div>
        {children}
    </section>;
}
