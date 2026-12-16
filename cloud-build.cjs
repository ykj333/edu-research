const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const schema = "prisma/cloud.prisma";
const source = fs.readFileSync("prisma/schema.prisma", "utf8");
fs.writeFileSync(
  schema,
  source
    .replace('provider = "sqlite"', 'provider = "postgresql"')
    .replace(
      'url = "file:./research.db"',
      'url = env("DATABASE_URL")\n directUrl = env("DATABASE_URL_UNPOOLED")',
    ),
);
function prisma(...args) {
  execFileSync(
    process.execPath,
    ["node_modules/prisma/build/index.js", ...args, "--schema", schema],
    { stdio: "inherit" },
  );
}
prisma("generate");
if (process.env.VERCEL_ENV === "production") {
  for (const name of [
    "DATABASE_URL",
    "DATABASE_URL_UNPOOLED",
    "SESSION_WRAP_KEY",
    "SCISPACE_API_KEY",
  ]) {
    if (!process.env[name]) throw Error("Missing " + name);
  }
  prisma("db", "push", "--skip-generate");
}
