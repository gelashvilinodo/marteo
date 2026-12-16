import ShopHeroNewYear from "@/components/shop/ShopHeroNewYear";
import type { ShopHeroProps } from "@/components/shop/ShopHeroCarousel";

/**
 * ჰერო, სანამ ბაზიდან ციფრები მოვა: საახალწლო სლაიდი (თარიღით, ბაზა არ სჭირდება) მაშინვე ჩანს — ის კარუსელის პირველი
 * სლაიდიცაა, ამიტომ მონაცემების მოსვლისას არაფერი იცვლება, მხოლოდ ისრები და წერტილები ემატება.
 * სეზონის გარეთ — იმავე ზომის მოციმციმე ბლოკი. ჩარჩო ShopHeroCarousel-ისაა.
 */
export default function ShopHeroPlaceholder({ newYear }: { newYear: ShopHeroProps["newYear"] }) {
    return <section aria-label="marteoShop სიახლეები" aria-busy="true" className="relative mx-auto w-[98%] pt-4 sm:pt-6">
        <div className="relative overflow-hidden rounded-[22px] sm:rounded-[30px]">
            {newYear
                ? <ShopHeroNewYear {...newYear} />
                : <div className="h-[264px] animate-pulse bg-border/60 motion-reduce:animate-none sm:h-[280px] lg:h-[320px]" />}
        </div>
    </section>;
}
