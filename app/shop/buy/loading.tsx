// ყიდვის გვერდის ჩონჩხი: მარცხნივ ველები, მარჯვნივ პატარა ქარდები და ღილაკი (ტელეფონზე ერთმანეთის ქვეშ).
// მხოლოდ ნაცრისფერი ბლოკები, წარწერების გარეშე.
const block = "rounded-full bg-border/60";
const card = "rounded-[24px] bg-surface shadow-[0_10px_28px_-16px_rgba(15,28,46,0.25)] ring-1 ring-black/[0.04] dark:ring-white/[0.06]";

export default function ShopBuyLoading() {
    return <main className="mx-auto max-w-6xl animate-pulse px-4 pb-16 pt-8 motion-reduce:animate-none sm:px-6" aria-busy="true">
        <p role="status" className="sr-only">იტვირთება…</p>
        <div className="mb-6">
            <div className={`${block} h-8 w-32`} />
            <div className={`${block} mt-2 h-4 w-48`} />
        </div>
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className={`${card} p-5 sm:p-6`}>
                <div className={`${block} h-6 w-52`} />
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    {[0, 1, 2, 3].map(index => <div key={index}><div className={`${block} h-4 w-20`} /><div className={`${block} mt-2 h-12`} /></div>)}
                    <div className="sm:col-span-2"><div className={`${block} h-4 w-24`} /><div className={`${block} mt-2 h-12`} /></div>
                    <div className="sm:col-span-2"><div className={`${block} h-4 w-40`} /><div className="mt-2 h-[5.5rem] rounded-[20px] bg-border/60" /></div>
                </div>
            </div>
            <div className={`${card} p-5`}>
                <div className={`${block} h-6 w-36`} />
                <div className="mt-4 space-y-2.5">
                    {[0, 1].map(index => <div key={index} className="flex items-center gap-3">
                        <div className="h-14 w-14 shrink-0 rounded-xl bg-border/60" />
                        <div className="flex-1"><div className={`${block} h-4 w-4/5`} /><div className={`${block} mt-2 h-3 w-1/2`} /></div>
                        <div className={`${block} h-4 w-12`} />
                    </div>)}
                </div>
                <div className="mt-5 space-y-3 border-t border-border pt-4">
                    {[0, 1, 2].map(index => <div key={index} className="flex justify-between"><div className={`${block} h-4 w-24`} /><div className={`${block} h-4 w-14`} /></div>)}
                </div>
                <div className={`${block} mt-5 h-12`} />
            </div>
        </div>
    </main>;
}
