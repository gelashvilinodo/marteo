// კალათის გვერდის ჩონჩხი: იგივე განლაგება, რაც ShopCartView-ს აქვს (ქალაქის არჩევა, მაღაზიების ბლოკები ქარდებით და
// მიწოდების ხაზით, შეჯამება / ტელეფონზე ქვედა ზოლი), რომ ჩატვირთვისას არაფერი გადახტეს.
// ჰედერი და ლაიმისფერი ზოლი layout-შია და ადგილზე რჩება; ჩონჩხი მხოლოდ გვერდის შიგთავსია.
// მხოლოდ ნაცრისფერი ბლოკები, წარწერების გარეშე: ჩონჩხი მაღაზიაზე არაფერს უნდა მიანიშნებდეს.
const block = "rounded-full bg-border/60";
const card = "bg-surface shadow-[0_10px_28px_-16px_rgba(15,28,46,0.25)] ring-1 ring-black/[0.04] dark:ring-white/[0.06]";

/** ორი მაღაზია: პირველში 2 ქარდი, მეორეში 1 — ისე, როგორც ჩვეულებრივ კალათაში. */
const GROUPS = [2, 1];

function RowSkeleton() {
    return <li className="pb-3">
        <div className={`flex gap-3 rounded-[24px] p-2.5 sm:gap-4 sm:p-3 ${card}`}>
            <div className="aspect-square w-24 shrink-0 self-start rounded-[18px] bg-border/60 sm:w-32" />
            <div className="flex min-w-0 flex-1 flex-col py-1">
                <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                        <div className={`${block} h-4 w-4/5`} />
                        <div className={`${block} mt-2 h-4 w-1/2 sm:hidden`} />
                    </div>
                    <div className={`${block} hidden h-7 w-7 shrink-0 md:block`} />
                </div>
                <div className="mt-2.5 flex items-center gap-3">
                    <div className="h-3.5 w-3.5 rounded-full bg-border/60" />
                    <div className={`${block} h-3.5 w-16`} />
                    <div className={`${block} h-3.5 w-14`} />
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                    <div className={`${block} h-10 w-[7.5rem]`} />
                    <div className={`${block} h-5 w-16`} />
                </div>
            </div>
        </div>
    </li>;
}

export default function ShopCartLoading() {
    return <main className="mx-auto max-w-6xl animate-pulse px-4 pb-16 pt-8 motion-reduce:animate-none sm:px-6" aria-busy="true">
        <p role="status" className="sr-only">იტვირთება…</p>
        <div className="mb-6">
            <div className="h-8 w-32 rounded-xl bg-border/60 sm:h-9 sm:w-40" />
            <div className={`${block} mt-2 h-3.5 w-56 max-w-full`} />
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="space-y-8">
                {/* ქალაქის არჩევა */}
                <div className="flex w-full flex-col gap-1.5 sm:max-w-xs">
                    <div className={`${block} h-4 w-32`} />
                    <div className={`${block} h-12 w-full`} />
                </div>

                {/* მაღაზიების ბლოკები */}
                {GROUPS.map((rows, group) => <section key={group}>
                    <div className="mb-3 flex items-center gap-3">
                        <div className="h-11 w-11 shrink-0 rounded-full bg-border/60" />
                        <div className="min-w-0 flex-1">
                            <div className={`${block} h-5 w-40 max-w-full`} />
                            <div className={`${block} mt-1.5 h-3 w-20`} />
                        </div>
                    </div>
                    <ul className="-mb-3">
                        {Array.from({ length: rows }, (_, index) => <RowSkeleton key={index} />)}
                    </ul>
                    <div className="mt-3 flex items-center gap-2 rounded-2xl bg-surface px-4 py-3 ring-1 ring-black/[0.04] dark:ring-white/[0.06]">
                        <div className="h-5 w-5 shrink-0 rounded-full bg-border/60" />
                        <div className={`${block} h-3.5 flex-1`} />
                        <div className={`${block} h-3.5 w-12`} />
                    </div>
                </section>)}
            </div>

            {/* დესკტოპი: შეჯამების ბლოკი */}
            <aside className={`hidden rounded-[24px] p-5 md:block lg:sticky lg:top-6 ${card}`}>
                <div className={`${block} h-5 w-28`} />
                <div className="mt-4 space-y-3">
                    {Array.from({ length: 3 }, (_, index) => <div key={index} className="flex justify-between gap-3">
                        <div className={`${block} h-3.5 w-28`} />
                        <div className={`${block} h-3.5 w-16`} />
                    </div>)}
                    <div className="flex justify-between gap-3 border-t border-border pt-3">
                        <div className={`${block} h-4 w-14`} />
                        <div className={`${block} h-4 w-20`} />
                    </div>
                </div>
                <div className={`${block} mt-5 h-12 w-full`} />
            </aside>
        </div>

        {/* ტელეფონი: ქვედა ზოლი (ჯამი + ყიდვა) */}
        <div className="sticky bottom-0 z-[5] mt-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
            <div className="flex items-center gap-3 rounded-full border border-border bg-surface p-1.5 pl-2">
                <div className="h-10 w-10 shrink-0 rounded-full bg-border/60" />
                <div className={`${block} h-6 flex-1`} />
                <div className={`${block} h-11 w-28 shrink-0`} />
            </div>
        </div>
    </main>;
}
