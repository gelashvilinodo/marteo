// მართეოს პარტნიორები. ერთი წყაროა საჯარო /partners გვერდისთვის და დაშბორდის
// „მართეოს შესახებ“ გვერდისთვის: ახალი პარტნიორი აქ ემატება.
export type Partner = {
    id: string;
    name: string;
    url: string;
    role: string;
    roleIcon: string;
    description: string;
    tags: string[];
    logo: { src: string; width: number; height: number };
    // ლოგოს ფონი: ზოგ ლოგოს თეთრი სიტყვა აქვს, ზოგს შავი, ამიტომ ფონი ორივე რეჟიმში ფიქსირებულია.
    logoBackground: string;
    // true - სურათი თავისი ფონითაა და ბარათს მთლიანად ავსებს.
    logoFill?: boolean;
};

export const webmint: Partner = {
    id: "webmint",
    name: "WebMint",
    url: "https://gelashvilinodo.github.io/webmint/",
    role: "ტექნოლოგიური პარტნიორი",
    roleIcon: "solar:code-square-bold-duotone",
    description:
        "ციფრული სტუდია, სადაც დიზაინი და კოდი ერთ გუნდშია. ქმნის ბრენდებს, საიტებს და ბიზნესზე მორგებულ სისტემებს - იდეიდან გაშვებამდე.",
    tags: ["ბრენდინგი", "ვებსაიტები", "ვებ-აპლიკაციები", "მხარდაჭერა"],
    logo: { src: "/images/leaflogo.svg", width: 2555, height: 702 },
    logoBackground: "bg-[#0b0f0e]",
};

export const reflex: Partner = {
    id: "reflex",
    name: "Reflex",
    url: "https://www.facebook.com/profile.php?id=61574072720427",
    role: "მარკეტინგული პარტნიორი",
    roleIcon: "solar:chart-2-bold-duotone",
    description:
        "მარკეტინგული კომპანია, რომელიც ბრენდებს ხმას აძლევს. იდეიდან კამპანიამდე, Reflex ზრუნავს, რომ თქვენს ბიზნესს ხედავდნენ, ახსოვდეთ და ირჩევდნენ.",
    tags: ["სოციალური მედია", "კრეატიული კამპანიები", "ციფრული რეკლამა", "სტრატეგია"],
    logo: { src: "/images/partners/reflex.jpg", width: 800, height: 800 },
    logoBackground: "bg-[linear-gradient(#070944,#1218a6)]",
    logoFill: true,
};

export const sunleon: Partner = {
    id: "sunleon",
    name: "SunLeon",
    url: "https://sunleonbags.com/",
    role: "მართეოს ერთგული მომხმარებელი",
    roleIcon: "solar:bag-heart-bold-duotone",
    description:
        "ჩანთების ონლაინ მაღაზია, სადაც ყოველი მოდელი გემოვნებით არის შერჩეული - მათთვის, ვინც დახვეწილ სტილს აფასებს.",
    tags: ["ჩანთები", "ონლაინ მაღაზია", "პრემიუმ ხარისხი"],
    logo: { src: "/images/partners/sunleon.svg", width: 2000, height: 1000 },
    logoBackground: "bg-[#fbf8f2]",
};

export const PARTNERS: readonly Partner[] = [webmint, reflex, sunleon];
