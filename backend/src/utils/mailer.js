import { ApiError } from "./ApiError.js";

// Emails a registered team its name and access code through Brevo.
export const sendAccessCodeEmail = async ({ to, leaderName, teamName, accessCode }) => {
  const { BREVO_API_KEY, BREVO_SENDER_EMAIL, BREVO_SENDER_NAME } = process.env;
  if (!BREVO_API_KEY || !BREVO_SENDER_EMAIL) {
    throw new ApiError(500, "Email is not configured on the server.");
  }

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": BREVO_API_KEY,
    },
    body: JSON.stringify({
      sender: { name: BREVO_SENDER_NAME, email: BREVO_SENDER_EMAIL },
      to: [{ email: to, name: leaderName }],
      subject: `Your team details - ${teamName}`,
      htmlContent: `Hi ${leaderName},
<p>Your team is registered for the Technical Treasure Hunt.</p>
<p>Team name: <b>${teamName}</b><br/>Access code: <b>${accessCode}</b></p>
<p>Use the access code to log in. Please keep it private.</p>`,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    console.error("Brevo email failed:", response.status, await response.text());
    // Not 502: the frontend treats 502 as "server down".
    throw new ApiError(500, "The email could not be sent. Check the server logs.");
  }
};
