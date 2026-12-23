export async function sendVerificationCodeEmail(
  toEmail: string,
  fullName: string,
  code: string
): Promise<{ sentVia: "brevo" | "console" }> {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const fromEmail = process.env.MAIL_FROM_EMAIL?.trim() || "sudhanshusekhar2807@gmail.com";
  const fromName = process.env.MAIL_FROM_NAME?.trim() || "CampusConnect Social";

  if (!apiKey) {
    console.info(`[CampusConnect Social] Verification code for ${toEmail}: ${code}`);
    return { sentVia: "console" };
  }

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: { name: fromName, email: fromEmail },
      to: [{ email: toEmail, name: fullName }],
      subject: "Verify your CampusConnect Social college account",
      htmlContent: `
        <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="margin:0 0 12px;color:#0f172a;">CampusConnect Social</h2>
          <p style="color:#334155;">Hi ${fullName},</p>
          <p style="color:#334155;">Use this 6-digit verification code to verify your college email:</p>
          <div style="font-size:28px;font-weight:700;letter-spacing:6px;padding:16px;text-align:center;background:#f8fafc;border-radius:8px;color:#0f172a;margin:16px 0;">
            ${code}
          </div>
          <p style="color:#64748b;font-size:13px;">This code expires in 15 minutes. Only verified college accounts can participate in CampusConnect Social.</p>
        </div>
      `,
      textContent: `Hi ${fullName}, your CampusConnect Social verification code is ${code}. It expires in 15 minutes.`,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    console.error("Brevo API error:", res.status, text);
    throw new Error("Failed to send verification email via Brevo.");
  }

  return { sentVia: "brevo" };
}
