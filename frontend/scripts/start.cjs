const { spawn } = require("node:child_process");
const { parseArgs } = require("node:util");

function startOptions(env = process.env, args = process.argv.slice(2)) {
  const { values } = parseArgs({
    args,
    options: {
      port: { type: "string", short: "p" },
      hostname: { type: "string", short: "H" },
    },
  });
  const port = values.port ?? env.PORT ?? "3001";
  const hostname = (values.hostname ?? env.HOST ?? "0.0.0.0").trim();
  if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }
  if (!hostname || /\s/.test(hostname)) {
    throw new Error("HOST must be a hostname or IP address without whitespace");
  }
  return ["start", "--port", String(Number(port)), "--hostname", hostname];
}

if (require.main === module) {
  try {
    const child = spawn(
      process.execPath,
      [require.resolve("next/dist/bin/next"), ...startOptions()],
      {
        stdio: "inherit",
        env: process.env,
      },
    );
    child.once("error", () => {
      console.error("Unable to start the Next.js server");
      process.exitCode = 1;
    });
    child.once("exit", (code) => {
      process.exitCode = code ?? 1;
    });
    for (const signal of ["SIGINT", "SIGTERM"]) {
      process.once(signal, () => child.kill(signal));
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { startOptions };
