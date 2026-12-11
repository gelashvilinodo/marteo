// მაღაზიის გვერდზე მხოლოდ პროდუქტების ჩონჩხი: ქავერი, ზოლი და კატეგორიები layout-შია და ადგილზე რჩება.
// იყენებს loading.tsx (პირველი გახსნა) და გვერდის Suspense (კატეგორიის / ძებნის / გვერდის შეცვლა).
const block = "rounded-xl bg-border/60";

export default function ShopProductsSkeleton() {
    return <main className="mx-auto max-w-7xl animate-pulse px-4 pb-16 sm:px-6 motion-reduce:animate-none" aria-busy="true">
        <p role="status" className="sr-only">იტვირთება…</p>
        <div className="mb-4 mt-6 flex items-center justify-between">
            <div className={`${block} h-7 w-48`} />
            <div className={`${block} h-4 w-24`} />
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => <div key={index} className="overflow-hidden rounded-2xl border border-border bg-surface">
                <div className="aspect-square w-full bg-border/60" />
                <div className="space-y-2 p-3">
                    <div className={`${block} h-4 w-full`} />
                    <div className={`${block} h-3 w-24`} />
                    <div className={`${block} h-8 w-20`} />
                </div>
            </div>)}
        </div>
    </main>;
}
