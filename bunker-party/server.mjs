import { execFile } from "node:child_process";
import http from "node:http";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { lobby, view, dispatch } from "./session.mjs";
import QR from "./qr/index.js";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const port = 8787,
  host = { role: "host", id: "tv" },
  sessions = new Map();
const local = (ip) =>
  /^(127\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.|192\.168\.|169\.254\.)/.test(ip);
let nets = {};
try {
  nets = os.networkInterfaces();
} catch {}
const urls = process.env.RUBOX_IP
  ? ["http://" + process.env.RUBOX_IP + ":" + port]
  : Object.values(nets)
      .flat()
      .filter((i) => !i.internal && i.family === "IPv4" && local(i.address))
      .map((i) => "http://" + i.address + ":" + port);
urls.sort(
  (a, b) => Number(b.includes("192.168.")) - Number(a.includes("192.168.")),
);
if (!urls.length) urls.push("http://127.0.0.1:" + port);
function qr(url) {
  const q = new QR(4, 0);
  q.addData(url);
  q.make();
  return (
    '<svg viewBox="-4 -4 41 41" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><rect x="-4" y="-4" width="41" height="41" fill="white"/><path d="' +
    q.modules
      .map((row, y) =>
        row.map((v, x) => (v ? "M" + x + " " + y + "h1v1h-1z" : "")).join(""),
      )
      .join("") +
    '"/></svg>'
  );
}
let s = lobby(),
  leader = null;
const seen = new Map();
setInterval(() => {
  if (leader && Date.now() - seen.get(leader) > 45000) {
    const next = s.roster.find((p) => Date.now() - seen.get(p.id) < 5000);
    if (next) {
      leader = next.id;
      s.revision++;
    }
  }
}, 2000);
setInterval(() => {
  if (s.game?.deadline && Date.now() >= s.game.deadline)
    s = dispatch(s, host, { type: "tick", phaseId: s.game.phaseId });
}, 150);
http
  .createServer(async (req, res) => {
    if (!local(req.socket.remoteAddress)) {
      res.writeHead(403);
      return res.end();
    }
    const path = req.url.split("?")[0],
      tv =
        req.socket.remoteAddress === "127.0.0.1" &&
        req.headers.host === "127.0.0.1:" + port &&
        req.headers["x-screen"] === "tv";
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
    );
    if (
      ![
        "127.0.0.1:" + port,
        "localhost:" + port,
        ...urls.map((u) => u.slice(7)),
      ].includes(req.headers.host)
    ) {
      res.writeHead(403);
      return res.end();
    }
    if (path === "/favicon.ico") {
      res.writeHead(204);
      return res.end();
    }
    try {
      if (path === "/api") {
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("Content-Type", "application/json");
        if (!["tv", "mobile"].includes(req.headers["x-screen"]))
          throw Error("Нет доступа");
        let token = req.headers.cookie?.match(/(?:^|; )rb=([\w-]+)/)?.[1];
        if (!sessions.has(token)) {
          token = randomUUID();
          sessions.set(token, randomUUID());
          res.setHeader(
            "Set-Cookie",
            "rb=" + token + "; HttpOnly; SameSite=Strict; Path=/",
          );
        }
        const id = sessions.get(token);
        if (!tv) seen.set(id, Date.now());
        if (req.method === "POST") {
          if (req.headers["x-screen"] === "tv") throw Error("Только просмотр");
          if (req.headers.origin !== "http://" + req.headers.host)
            throw Error("Нет доступа");
          let body = "";
          req.setEncoding("utf8");
          for await (const chunk of req) {
            body += chunk;
            if (body.length > 5000) throw Error("Слишком длинная команда");
          }
          const a = JSON.parse(body);
          if (
            a.type === "join" &&
            (!Number.isInteger(a.avatar) ||
              a.avatar < 1 ||
              a.avatar > 16 ||
              s.roster.some((p) => p.avatar === a.avatar))
          )
            throw Error("Выберите свободный портрет");
          if (a.type === "transfer") {
            if (
              id !== leader ||
              a.phaseId !== view(s).phaseId ||
              !s.roster.find((p) => p.id === a.targetId)
            )
              throw Error("Передача недоступна");
            leader = a.targetId;
            s.revision++;
          } else {
            if (a.type === "kick" && a.targetId === leader)
              throw Error("Сначала передайте роль");
            s = dispatch(
              s,
              id === leader &&
                [
                  "settings",
                  "start",
                  "advance",
                  "pause",
                  "resume",
                  "lobby",
                  "kick",
                ].includes(a.type)
                ? host
                : { role: "player", id },
              a,
            );
            if (!leader && a.type === "join") leader = id;
          }
          if (a.type === "join") s.roster.at(-1).avatar = a.avatar;
        }
        if (req.url === "/api?" + s.id + "-" + s.revision) {
          res.writeHead(204);
          return res.end();
        }
        const mine = !tv && s.roster.some((p) => p.id === id) ? id : null;
        return res.end(
          JSON.stringify({
            ...view(s, mine),
            mine,
            tv,
            leader,
            stamp: s.id + "-" + s.revision,
            clock: Date.now(),
            urls: tv ? urls : [],
          }),
        );
      }
      if (/^\/qr\d+$/.test(path)) {
        res.setHeader("Content-Type", "image/svg+xml");
        return res.end(qr(urls[+path.slice(3)]));
      }
      const file = ["/", "/tv"].includes(path) ? "/index.html" : path;
      if (!/^\/(a\/)?[\w-]+\.(css|js|html|png|webp)$/.test(file)) throw Error();
      if (/\.(webp|png)$/.test(file))
        res.setHeader("Cache-Control", "private, max-age=3600");
      const data = readFileSync("public" + file);
      res.setHeader(
        "Content-Type",
        {
          js: "text/javascript",
          html: "text/html",
          css: "text/css",
          png: "image/png",
          webp: "image/webp",
        }[file.split(".").pop()],
      );
      res.end(data);
    } catch (e) {
      res.writeHead(400);
      res.end(JSON.stringify({ error: e.message }));
    }
  })
  .listen(port, "0.0.0.0", () => {
    console.log("TV http://127.0.0.1:8787/tv", urls);
    if (process.platform === "win32")
      execFile("cmd.exe", ["/c", "start", "", "http://127.0.0.1:8787/tv"]);
  });
