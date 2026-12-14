import "dotenv/config";
import nodemailer from "nodemailer";

/**
 * Initializes the mail transporter:
 * 1. Uses Gmail App Password if EMAIL_PASS / EMAIL_APP_PASSWORD is set.
 * 2. Otherwise attempts Gmail OAuth2 with CLIENT_ID, CLIENT_SECRET, REFRESH_TOKEN.
 * 3. Falls back to a Nodemailer Ethereal test account if Gmail credentials are expired or missing.
 */
async function initTransporter() {
  const rawPass = process.env.EMAIL_PASS || process.env.EMAIL_APP_PASSWORD || "";
  const appPassword = rawPass.replace(/\s+/g, "");

  if (process.env.EMAIL_USER && appPassword) {
    const gmailPassTransporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: appPassword,
      },
    });

    try {
      await gmailPassTransporter.verify();
      console.log("Email server is ready to send messages (Gmail App Password)");
      return gmailPassTransporter;
    } catch (error) {
      console.warn(`Gmail App Password connection failed (${error.message}). Trying fallback...`);
    }
  }

  if (
    process.env.EMAIL_USER &&
    process.env.CLIENT_ID &&
    process.env.CLIENT_SECRET &&
    process.env.REFRESH_TOKEN
  ) {
    const oauthTransporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        type: "OAuth2",
        user: process.env.EMAIL_USER,
        clientId: process.env.CLIENT_ID,
        clientSecret: process.env.CLIENT_SECRET,
        refreshToken: process.env.REFRESH_TOKEN,
      },
    });

    try {
      await oauthTransporter.verify();
      console.log("Email server is ready to send messages (Gmail OAuth2)");
      return oauthTransporter;
    } catch (error) {
      console.warn(
        `Gmail OAuth2 unavailable (${error.message}). Switching to Ethereal test email service.`
      );
    }
  }

  try {
    const testAccount = await nodemailer.createTestAccount();
    const etherealTransporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });

    await etherealTransporter.verify();
    console.log("Email server is ready to send messages (Ethereal test mode)");
    return etherealTransporter;
  } catch (error) {
    console.warn(`Email service disabled (${error.message}).`);
    return null;
  }
}

const transporterPromise = initTransporter();

// Function to send email
export const sendEmail = async (to, subject, text, html) => {
  if (!to) {
    return;
  }

  try {
    const activeTransporter = await transporterPromise;
    if (!activeTransporter) {
      return;
    }

    const fromAddress = process.env.EMAIL_USER || "no-reply@banktify.local";
    const info = await activeTransporter.sendMail({
      from: `"Banktify" <${fromAddress}>`,
      to,
      subject,
      text,
      html,
    });

    console.log("Message sent: %s", info.messageId);
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      console.log("Preview URL (Ethereal test inbox — not sent to real Gmail): %s", previewUrl);
    }
  } catch (error) {
    console.error("Error sending email:", error.message);
  }
};

export async function sendRegisterationEmail(userEmail, name) {
  const subject = "Welcome to Banktify";
  const text = `Hello ${name},\n\nThank you for registering at Banktify. We're glad to have you with us!\n\nBest regards,\nThe Banktify Team`;
  const html = `<p>Hello ${name},</p><p>Thank you for registering at Banktify. We're glad to have you with us!</p><p>Best regards,<br>The Banktify Team</p>`;

  await sendEmail(userEmail, subject, text, html);
}

export async function sendTransactionEmail(userEmail, name, amount, toAccount) {
  const subject = "Transaction Successful";
  const text = `Hello ${name},\n\nYour transaction of ${amount} to account ${toAccount} was successful.\n\nBest regards,\nThe Banktify Team`;
  const html = `<p>Hello ${name},</p><p>Your transaction of ${amount} to account ${toAccount} was successful.</p><p>Best regards,<br>The Banktify Team</p>`;

  await sendEmail(userEmail, subject, text, html);
}

export async function sendTransactionFailureEmail(userEmail, name, amount, toAccount) {
  const subject = "Transaction Failed";
  const text = `Hello ${name},\n\nWe regret to inform you that your transaction of ${amount} to account ${toAccount} has failed. Please try again later.\n\nBest regards,\nThe Banktify Team`;
  const html = `<p>Hello ${name},</p><p>We regret to inform you that your transaction of ${amount} to account ${toAccount} has failed. Please try again later.</p><p>Best regards,<br>The Banktify Team</p>`;

  await sendEmail(userEmail, subject, text, html);
}
