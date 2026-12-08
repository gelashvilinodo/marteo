import { escapeHtml } from "@/lib/security/html";
import { reserveEmail, sendTracked } from "@/lib/email/email-log";
import { Resend } from "resend";
import { devDeliveryToConsole, logDevDelivery } from "@/lib/dev/dev-delivery";

type SendVerificationEmailParams = {
  to: string;
  firstName: string;
  token: string;
};

export async function sendVerificationEmail({
  to,
  firstName,
  token,
}: SendVerificationEmailParams) {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL;

  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured");
  }

  if (!fromEmail) {
    throw new Error("RESEND_FROM_EMAIL is not configured");
  }

  await reserveEmail("verification", to);

  if (devDeliveryToConsole()) {
    logDevDelivery("email", to, `verification code=${token}`);
    return null;
  }

  const resend = new Resend(apiKey);

  const { data, error } = await sendTracked("verification", to, () => resend.emails.send({
    from: fromEmail,
    to: [to],
    subject: "MARTEO - ელფოსტის დადასტურება",
    html: `
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
    <h2>მოგესალმებით MARTEO-ზე, ${escapeHtml(firstName)}!</h2>

    <p>
      თქვენი ელფოსტის დასადასტურებელი კოდია:
    </p>

    <div
      style="
        margin: 24px 0;
        padding: 18px 24px;
        background: #0F1C2E;
        color: #ffffff;
        font-size: 32px;
        font-weight: 700;
        letter-spacing: 10px;
        text-align: center;
        border-radius: 10px;
      "
    >
      ${escapeHtml(token)}
    </div>

    <p>
      ჩაწერეთ ეს 6-ნიშნა კოდი MARTEO-ზე.
    </p>

    <p>
      კოდი მოქმედებს 10 წუთის განმავლობაში.
    </p>

    <p>MARTEO.GE</p>
  </div>
`,
  }));

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

/** marteoShop: მყიდველის შესვლის 6-ნიშნა კოდი (პაროლის გარეშე შესვლა). */
export async function sendShopLoginEmail({ to, code }: { to: string; code: string }) {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL;
  if (!apiKey) throw new Error("RESEND_API_KEY is not configured");
  if (!fromEmail) throw new Error("RESEND_FROM_EMAIL is not configured");

  await reserveEmail("shop-login", to);

  if (devDeliveryToConsole()) {
    logDevDelivery("email", to, `shop login code=${code}`);
    return null;
  }

  const { data, error } = await sendTracked("shop-login", to, () => new Resend(apiKey).emails.send({
    from: fromEmail,
    to: [to],
    subject: `marteoShop - შესვლის კოდი ${code}`,
    html: `
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
    <h2>შესვლა marteoShop-ზე</h2>
    <p>თქვენი შესვლის კოდია:</p>
    <div style="margin: 24px 0; padding: 18px 24px; background: #0F1C2E; color: #C4F000; font-size: 32px; font-weight: 700; letter-spacing: 10px; text-align: center; border-radius: 10px;">
      ${escapeHtml(code)}
    </div>
    <p>ჩაწერეთ ეს 6-ნიშნა კოდი marteoShop-ის შესვლის ფანჯარაში. კოდი მოქმედებს 10 წუთის განმავლობაში.</p>
    <p style="color: #6b6b6b;">თუ შესვლა თქვენ არ გიცდიათ, უბრალოდ უგულებელყავით ეს წერილი.</p>
    <p>MARTEO.GE</p>
  </div>
`,
  }));

  if (error) throw new Error(error.message);
  return data;
}
