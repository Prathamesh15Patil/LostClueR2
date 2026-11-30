import "dotenv/config";
import app from "./src/app.js";
import connectDb from "./src/db/db.js";

const requiredEnvironmentVariables = [
  "ADMIN_USERNAME",
  "ADMIN_PASSWORD",
  "ADMIN_JWT_SECRET",
];
const missingEnvironmentVariables = requiredEnvironmentVariables.filter(
  (name) => !process.env[name]?.trim(),
);

if (missingEnvironmentVariables.length > 0) {
  console.error(
    `Missing required environment variables: ${missingEnvironmentVariables.join(", ")}`,
  );
  process.exit(1);
}

if (Buffer.byteLength(process.env.ADMIN_JWT_SECRET, "utf8") < 32) {
  console.error("ADMIN_JWT_SECRET must be at least 32 bytes long.");
  process.exit(1);
}

if (process.env.ADMIN_JWT_SECRET === process.env.JWT_SECRET) {
  console.error("ADMIN_JWT_SECRET must be different from JWT_SECRET.");
  process.exit(1);
}

const adminCookieSameSite = process.env.ADMIN_COOKIE_SAME_SITE || "lax";
if (!["lax", "strict", "none"].includes(adminCookieSameSite)) {
  console.error("ADMIN_COOKIE_SAME_SITE must be lax, strict, or none.");
  process.exit(1);
}

if (adminCookieSameSite === "none" && process.env.NODE_ENV !== "production") {
  console.error(
    "ADMIN_COOKIE_SAME_SITE=none requires NODE_ENV=production so cookies use Secure.",
  );
  process.exit(1);
}

const startServer = async () => {
  try {
    await connectDb();
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message.replace(
            /mongodb(?:\+srv)?:\/\/[^\s]*/gi,
            "[redacted MongoDB URI]",
          )
        : "Unknown MongoDB connection error";
    console.error("Failed to connect to MongoDB:", message);
    process.exitCode = 1;
    return;
  }

  const port = process.env.PORT || 3002;
  app.listen(port, () => {
    console.log(`Server is running on port ${port}`);
  });
};

await startServer();
