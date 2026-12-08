// მაღაზიის მთავარი და ერთი მაღაზიის გვერდის ჩონჩხი (პროდუქტის გვერდს თავისი აქვს). ჰედერი layout-შია და ადგილზე რჩება.
// მხოლოდ ნაცრისფერი ბლოკები, წარწერების გარეშე: ჩონჩხი მაღაზიაზე არაფერს უნდა მიანიშნებდეს.
const block = "rounded-xl bg-border/60";

export default function ShopLoading() {
    return <main className="mx-auto max-w-7xl animate-pulse px-4 pb-16 pt-6 motion-reduce:animate-none sm:px-6" aria-busy="true">
        <p role="status" className="sr-only">იტვირთება…</p>
        <div className={`${block} h-8 w-72 max-w-full`} />
        <div className={`${block} mt-3 h-4 w-96 max-w-full`} />
        <div className="mt-6 flex gap-2 overflow-hidden">
            {Array.from({ length: 8 }, (_, index) => <div key={index} className="h-10 w-28 shrink-0 rounded-full bg-border/60" />)}
        </div>
        <div className={`${block} mt-8 h-6 w-48`} />
        <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => <div key={index} className="overflow-hidden rounded-2xl border border-border bg-surface">
                <div className="aspect-square w-full bg-border/60" />
                <div className="space-y-2 p-3">
                    <div className={`${block} h-3 w-24`} />
                    <div className={`${block} h-4 w-full`} />
                    <div className={`${block} h-5 w-16`} />
                </div>
            </div>)}
        </div>
    </main>;
}
