const nodemailer = require("nodemailer");

const port = Number(process.env.MAIL_PORT || 465);

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port,
  secure: port === 465,
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
  },
  connectionTimeout: 15000,
  socketTimeout: 20000,
});

async function sendVerificationCode(to, name, code) {
  // اگه ایمیل تنظیم نشده بود، کد رو تو ترمینال چاپ می‌کنیم (فقط برای تست)
  if (!process.env.MAIL_USER || !process.env.MAIL_PASS) {
    console.log(`[DEV] Verification code for ${to}: ${code}`);
    return;
  }

  await transporter.sendMail({
    from: `"تک‌شاپ" <${process.env.MAIL_USER}>`,
    to,
    subject: "کد تأیید ایمیل تک‌شاپ",
    html: `
      <div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:480px;margin:auto;padding:28px;border:1px solid #e5e7eb;border-radius:16px;">
        <h2 style="margin:0 0 12px;color:#4f46e5;">تک‌شاپ</h2>
        <p style="font-size:16px;">سلام ${name} عزیز،</p>
        <p style="font-size:15px;color:#475569;">برای تکمیل ثبت‌نام، این کد را در سایت وارد کنید:</p>
        <div dir="ltr" style="text-align:center;font-size:34px;letter-spacing:10px;font-weight:bold;background:#eef2ff;color:#4f46e5;padding:18px;border-radius:12px;margin:20px 0;">${code}</div>
        <p style="font-size:13px;color:#94a3b8;">این کد ۱۰ دقیقه اعتبار دارد. اگر شما ثبت‌نام نکرده‌اید، این ایمیل را نادیده بگیرید.</p>
      </div>
    `,
  });
}

module.exports = { sendVerificationCode };
