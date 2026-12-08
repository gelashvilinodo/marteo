// მომხმარებლის გზამკვლევი: სტატიკური ფაილი public/guide-ში, საიტიდან ბმული არ აქვს.
// სახელი შემთხვევითია, ამიტომ მხოლოდ ის ხსნის, ვისაც ბმულს გავუგზავნით.
// ძველი ბმულის გასაუქმებლად ფაილს სახელი შეუცვალე და აქაც განაახლე.
export const GUIDE_PATH = "/guide/0493cab39bba18fe11c5.html";

export function guideUrl() {
    return new URL(GUIDE_PATH, process.env.APP_URL || "https://marteo.ge").toString();
}
