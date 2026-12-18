// „ჩემი შეკვეთების“ ჩონჩხი: დღის სათაურები და იგივე ქარდები (ფოტოების რიგით), წარწერების გარეშე.
const card = "rounded-[24px] bg-surface shadow-[0_10px_28px_-16px_rgba(15,28,46,0.25)] ring-1 ring-black/[0.04] dark:ring-white/[0.06]";
const block = "rounded-full bg-border/60";

export default function ShopOrdersLoading() {
    return <main className="mx-auto max-w-2xl animate-pulse px-4 pb-16 pt-8 motion-reduce:animate-none sm:px-6" aria-busy="true">
        <p role="status" className="sr-only">იტვირთება…</p>
        <div className="h-8 w-48 rounded-xl bg-border/60 sm:h-9" />
        <div className={`${block} mt-2 h-4 w-40`} />
        <div className="mt-6 space-y-8">
            {[2, 1].map((count, group) => <div key={group}>
                <div className={`${block} mb-3 h-4 w-24`} />
                <div className="space-y-4">
                    {Array.from({ length: count }, (_, index) => <div key={index} className={`${card} p-4 sm:p-5`}>
                        <div className="flex items-center justify-between">
                            <div className={`${block} h-6 w-24`} />
                            <div className={`${block} h-4 w-10`} />
                        </div>
                        <div className="mt-4 grid grid-cols-4 gap-2.5 sm:gap-3">
                            {Array.from({ length: 3 }, (_, photo) => <div key={photo}>
                                <div className="aspect-square w-full rounded-2xl bg-border/60" />
                                <div className={`${block} mt-1.5 h-3 w-3/4`} />
                            </div>)}
                        </div>
                        <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3">
                            <div className={`${block} h-4 w-1/3`} />
                            <div className={`${block} h-5 w-16`} />
                        </div>
                    </div>)}
                </div>
            </div>)}
        </div>
    </main>;
}
