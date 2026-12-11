// en-US: სერვერი და ბრაუზერი ka-GE-ს სხვადასხვაგვარად აჯგუფებს და hydration ტყდება.
export const money = (value: string) => `${Number(value).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ₾`;
