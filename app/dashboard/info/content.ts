import { REFUND_WINDOW_DAYS, TRIAL_DAYS } from "@/lib/subscription/plans";

// მოკლე ვერსიაა: ყოველი პუნქტი /privacy და /terms გვერდების ტექსტს ემყარება.
// იქ ცვლილებისას აქაც შეამოწმეთ, რომ ორი ადგილი ერთმანეთს არ ეწინააღმდეგებოდეს.
export const protection = [
    {
        icon: "solar:shield-user-bold-duotone",
        title: "მონაცემები თქვენ გეკუთვნით",
        text: "შეკვეთები, პროდუქტები, მომხმარებლები და ხარჯები თქვენია. მათ არ ვყიდით და სარეკლამო მიზნით არ ვიყენებთ.",
    },
    {
        icon: "solar:users-group-rounded-bold-duotone",
        title: "ხედავს მხოლოდ თქვენი გუნდი",
        text: "ბიზნესის მონაცემებს მხოლოდ თქვენ და თქვენ მიერ დამატებული გუნდის წევრები ხედავენ.",
    },
    {
        icon: "solar:lock-password-bold-duotone",
        title: "დაშიფრული კავშირი და პაროლი",
        text: "კავშირი დაშიფრულია. პაროლს დაშიფრული სახით ვინახავთ - მისი ნახვა ჩვენც არ შეგვიძლია.",
    },
    {
        icon: "solar:card-bold-duotone",
        title: "ბარათის მონაცემებს ვერ ვხედავთ",
        text: "გადახდას ამუშავებს საქართველოს ბანკი. ბარათის სრულ ნომერს და CVV კოდს მართეო არ ხედავს და არ ინახავს.",
    },
    {
        icon: "solar:user-check-bold-duotone",
        title: "თქვენი უფლებები",
        text: "შეგიძლიათ მიიღოთ მონაცემების ასლი, შეასწოროთ ან წაშალოთ ისინი. ანგარიშის წაშლა თავად შეგიძლიათ „ჩემი პროფილიდან“.",
    },
    {
        icon: "solar:document-text-bold-duotone",
        title: "კანონის შესაბამისად",
        text: "მონაცემებს ვამუშავებთ საქართველოს კანონის „პერსონალურ მონაცემთა დაცვის შესახებ“ შესაბამისად.",
    },
];

export const terms = [
    {
        icon: "solar:gift-bold-duotone",
        text: `პირველ ბიზნესზე ${TRIAL_DAYS} დღე მართეოს უფასოდ ცდით, ბარათის მიბმის გარეშე.`,
    },
    {
        icon: "solar:refresh-bold-duotone",
        text: "გამოწერა არჩეული პერიოდით (თვე ან წელი) ავტომატურად განახლდება, სანამ არ გააუქმებთ.",
    },
    {
        icon: "solar:calendar-mark-bold-duotone",
        text: "გაუქმება ნებისმიერ დროს შეგიძლიათ. გეგმა გადახდილი პერიოდის ბოლომდე მოქმედებს, მონაცემები კი არ იშლება.",
    },
    {
        icon: "solar:chat-square-bold-duotone",
        text: "ნაყიდი SMS პაკეტის თანხა არ ბრუნდება, სამაგიეროდ ნაყიდ SMS-ს ვადა არ გასდის.",
    },
];

export const refundSteps = [
    { when: "გადახდის დღის ბოლომდე", result: "სრულად ბრუნდება", tone: "text-success" },
    { when: `მომდევნო ${REFUND_WINDOW_DAYS} დღის განმავლობაში`, result: "ბანკის საკომისიოს გამოკლებით", tone: "text-warning" },
    { when: "ამ ვადის შემდეგ", result: "აღარ ბრუნდება", tone: "text-text-secondary" },
];
