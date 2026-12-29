import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { startServer } from "./runtime.mjs";

const server = await startServer({ recordedOnly:true, root: fileURLToPath(new URL("./public/", import.meta.url)) });
const url = `http://127.0.0.1:${server.port}/tv`;
console.log("TV", url, server.urls);
if (process.platform === "win32")
  execFile("cmd.exe", ["/c", "start", "", url]);
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => server.close().catch(console.error));
