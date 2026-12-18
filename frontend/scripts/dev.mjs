import { createServer } from "vite";
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
const python = resolve(
  "..",
  ".venv",
  process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
);
const server = await createServer({
  server: {
    host: "localhost",
    port: 5173,
    strictPort: true,
    proxy: { "/demo": { target: "http://127.0.0.1:8767", changeOrigin: true } },
  },
});
const api = spawn(existsSync(python) ? python : "python", ["portal_demo.py"], {
  cwd: "../backend",
  stdio: "inherit",
});
let closing = false;
async function stop(code = 0) {
  if (closing) return;
  closing = true;
  api.kill();
  await server.close();
  process.exit(code);
}
api.on("error", (e) => {
  console.error(e.message);
  stop(1);
});
api.on("exit", () => {
  if (!closing) {
    console.error("Demo stopped. Check Python dependencies and port 8767.");
    stop(1);
  }
});
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop());
try {
  await server.listen();
  server.printUrls();
} catch (e) {
  console.error(e.message);
  await stop(1);
}
