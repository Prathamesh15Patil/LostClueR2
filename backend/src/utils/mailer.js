import nodemailer from "nodemailer";

let transporter;

const getTransporter = () => {
  const { MAIL_USER, MAIL_APP_PASSWORD } = process.env;
  if (!MAIL_USER || !MAIL_APP_PASSWORD) {
    throw new Error("MAIL_USER and MAIL_APP_PASSWORD are not configured");
  }

  transporter ??= nodemailer.createTransport({
    service: "gmail",
    auth: { user: MAIL_USER, pass: MAIL_APP_PASSWORD },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return transporter;
};

// Emails a newly registered team its name and access code.
export const sendAccessCodeEmail = ({ to, leaderName, teamName, accessCode }) =>
  getTransporter().sendMail({
    from: `Technical Treasure Hunt <${process.env.MAIL_USER}>`,
    to,
    subject: `Your team details - ${teamName}`,
    text: [
      `Hello ${leaderName},`,
      "",
      "Your team is registered for the Technical Treasure Hunt.",
      "",
      `Team name: ${teamName}`,
      `Access code: ${accessCode}`,
      "",
      "Use the access code to log in. Keep it private.",
    ].join("\n"),
  });
