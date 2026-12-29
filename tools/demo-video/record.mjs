// Records the Scarlit demo video: real apps, real clicks, a real edit and rebuild.
// Usage: node record.mjs <edge.exe> <repo dir> <out dir>   (see tools/README.md)
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";

const [edge, repo, out] = process.argv.slice(2);
const here = fileURLToPath(new URL(".", import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const WIDTH = 1600, HEIGHT = 900, SCALE = 1.2;

// --- The Scarlit server, one app at a time ---------------------------------------------------
let server = null;
async function serve(app) {
  server = spawn(join(repo, "build", "scarlit.exe"), ["run", app, "--no-browser"], { cwd: repo });
  let log = "";
  server.stdout.on("data", (d) => { log += d; });
  server.stderr.on("data", (d) => { log += d; });
  for (let i = 0; i < 600 && !log.includes("Scarlit is serving"); i++) { await sleep(100); }
  if (!log.includes("Scarlit is serving")) { throw new Error("The server did not start:\n" + log); }
  console.log(`serving ${app} (PID ${server.pid})`);
}
function stopServer() {
  if (server) { spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"]); server = null; }
}

// --- The browser --------------------------------------------------------------------------
const port = 9344;
const profile = join(out, "profile");
rmSync(profile, { recursive: true, force: true });
const browser = spawn(edge, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  "--disable-site-isolation-trials", "--disable-features=IsolateOrigins,site-per-process",
  "--hide-scrollbars", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
  "--disable-backgrounding-occluded-windows", "--window-size=1600,900", "about:blank"], { stdio: "ignore" });
let target;
for (let i = 0; i < 50 && !target; i++) {
  await sleep(200);
  try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page"); } catch {}
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let next = 1;
const waiting = new Map();
const frames = [];
let recording = false;
let appContext = 0;
ws.addEventListener("message", (m) => {
  const msg = JSON.parse(m.data);
  if (waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); }
  if (msg.method === "Page.screencastFrame") {
    if (recording) { frames.push({ data: msg.params.data, t: msg.params.metadata.timestamp }); }
    ws.send(JSON.stringify({ id: next++, method: "Page.screencastFrameAck", params: { sessionId: msg.params.sessionId } }));
  }
  if (msg.method === "Runtime.executionContextCreated") {
    const c = msg.params.context;
    if (process.env.DEBUG_CONTEXTS) { console.log("context", c.id, c.origin, JSON.stringify(c.auxData)); }
    if (c.origin === "http://127.0.0.1:8501" && c.auxData && c.auxData.isDefault) { appContext = c.id; }
  }
  if (msg.method === "Runtime.exceptionThrown") { console.log("page error:", msg.params.exceptionDetails.exception?.description); }
});
const started = Date.now();
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = next++;
  const label = method + " " + (params.expression ? params.expression.slice(0, 60).replace(/\s+/g, " ") : (params.type || ""));
  if (process.env.DEBUG_STEPS) { console.log(((Date.now() - started) / 1000).toFixed(1), label); }
  const timer = setTimeout(() => { waiting.delete(id); reject(new Error("no answer in 15 s to " + label)); }, 15000);
  waiting.set(id, (msg) => { clearTimeout(timer); resolve(msg); });
  ws.send(JSON.stringify({ id, method, params }));
});
const run = async (js) => {
  const res = await send("Runtime.evaluate", { expression: js, awaitPromise: true, returnByValue: true });
  if (res.result.exceptionDetails) { throw new Error(js.slice(0, 80) + ": " + res.result.exceptionDetails.exception.description); }
  return res.result.result.value;
};
// Runs `js` inside the app, in its frame.
const inApp = async (js) => {
  const res = await send("Runtime.evaluate", { expression: js, contextId: appContext, awaitPromise: true, returnByValue: true });
  if (res.error) { throw new Error(`in the app (context ${appContext}): ${res.error.message}`); }
  if (res.result.exceptionDetails) { throw new Error(js.slice(0, 80) + ": " + res.result.exceptionDetails.exception.description); }
  return res.result.result.value;
};
// Waits until `js` is true inside the app.
async function waitInApp(js, ms = 20000) {
  for (let waited = 0; waited < ms; waited += 100) {
    if (appContext && await inApp(js).catch(() => false)) { return; }
    await sleep(100);
  }
  console.log("context", appContext, "frame shows:", await inApp(`location.href + " | " + document.readyState + " | " + document.body.innerText.slice(0, 400)`).catch((e) => String(e)));
  throw new Error(`the app never showed: ${js}`);
}
// Where the app's frame sits in the page.
const frameAt = () => run(`(function () { var r = document.getElementById("app").getBoundingClientRect(); return { x: r.left, y: r.top }; })()`);
await send("Runtime.enable");
await send("Page.enable");
await send("Page.bringToFront");
await send("Emulation.setFocusEmulationEnabled", { enabled: true });
await send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: HEIGHT, deviceScaleFactor: SCALE, mobile: false });
await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });

// --- Recording, in segments ----------------------------------------------------------------
const segments = [];
async function startSegment() {
  frames.length = 0;
  recording = true;
  await send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: WIDTH * SCALE, maxHeight: HEIGHT * SCALE, everyNthFrame: 1 });
  await sleep(300);
}
async function endSegment(name) {
  await sleep(200);
  const end = Date.now() / 1000;
  recording = false;
  await send("Page.stopScreencast");
  const dir = join(out, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const list = [];
  frames.forEach((f, i) => {
    const file = `f${String(i).padStart(5, "0")}.jpg`;
    writeFileSync(join(dir, file), Buffer.from(f.data, "base64"));
    const until = i + 1 < frames.length ? frames[i + 1].t : end;
    list.push(`file '${file}'`, `duration ${Math.max(0.001, until - f.t).toFixed(4)}`);
  });
  list.push(`file 'f${String(frames.length - 1).padStart(5, "0")}.jpg'`);
  writeFileSync(join(dir, "list.txt"), list.join("\n") + "\n");
  segments.push(name);
  console.log(`${name}: ${frames.length} frames, ${(end - frames[0].t).toFixed(1)} s`);
}

// --- Acting --------------------------------------------------------------------------------
const caption = (html) => run(`studio.caption(${JSON.stringify(html)})`);
const hold = sleep;
async function moveTo(x, y, ms = 650) {
  await run(`studio.cursorTo(${x}, ${y}, ${ms})`);
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
}
async function clickAt(x, y) {
  await moveTo(x, y);
  await sleep(120);
  await run("studio.pulse()");
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
}
async function clickApp(selector, text) {
  const p = await inApp(`(function () {
    var all = Array.prototype.slice.call(document.querySelectorAll(${JSON.stringify(selector)}));
    var text = ${JSON.stringify(text || "")};
    var el = text ? all.find(function (n) { return n.textContent.trim() === text; }) : all[0];
    if (!el) { return null; }
    el.scrollIntoView({ block: "nearest" });
    var r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if (!p) { throw new Error(`nothing matches ${selector} ${text || ""}`); }
  const f = await frameAt();
  await clickAt(f.x + p.x, f.y + p.y);
}
/// Drags the `index`th slider of the app from its value to `to`, in `steps` moves.
async function drag(index, to, ms = 1400) {
  const f = await frameAt();
  const s = await inApp(`(function () {
    var input = document.querySelectorAll("input[type=range]")[${index}];
    input.scrollIntoView({ block: "nearest" });
    var r = input.getBoundingClientRect();
    return { left: r.left, width: r.width, y: r.top + r.height / 2, min: +input.min, max: +input.max, value: +input.value };
  })()`);
  s.left += f.x;
  s.y += f.y;
  const thumb = 16; // the thumb's width: its centre runs from left + 8 to right - 8
  const xOf = (v) => s.left + thumb / 2 + (s.width - thumb) * (v - s.min) / (s.max - s.min);
  const from = xOf(s.value), x1 = xOf(to);
  await moveTo(from, s.y);
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: from, y: s.y, button: "left", clickCount: 1 });
  const steps = Math.round(ms / 40);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, x = from + (x1 - from) * e;
    run(`studio.cursorTo(${x}, ${s.y}, 30)`);
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y: s.y, button: "left", buttons: 1 });
    await sleep(40);
  }
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: x1, y: s.y, button: "left", clickCount: 1 });
}

// The studio page, served from this computer only.
const studioServer = createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(readFileSync(join(here, "studio.html")));
}).listen(8600, "127.0.0.1");
const studioUrl = "http://127.0.0.1:8600/";
const dashboardFile = join(repo, "examples", "dashboard", "dashboard.blood");
const original = readFileSync(dashboardFile, "utf8");
const EDIT_FROM = "ui.line_chart_series(month_names(), trend)";
const EDIT_TO = "ui.area_chart_series(month_names(), trend)";

try {
  // 1. The dashboard, beside its code.
  await serve("examples/dashboard");
  const codeLines = original.split("\n");
  const editLine = codeLines.findIndex((l) => l.includes(EDIT_FROM)) + 1;
  await send("Page.navigate", { url: studioUrl });
  await sleep(800);
  await run(`studio.setup(${JSON.stringify({ layout: "editor", file: "dashboard.blood", code: original, first: editLine - 17, url: "http://127.0.0.1:8501/" })})`);
  await sleep(1500);
  await waitInApp(`!!document.querySelector("input[type=radio]")`);
  await sleep(800);
  await startSegment();
  await caption("A sales dashboard in <b>one Blood file</b>. No HTML, no JavaScript");
  await moveTo(1000, 420, 900);
  await hold(1600);
  await caption("Every input reruns <code>draw</code>, top to bottom");
  await clickApp('input[type=radio][value="2025"]');
  await hold(1500);
  await clickApp('input[type=radio][value="2026"]');
  await hold(1000);
  await clickApp('.sc-chip button[aria-label="Remove West"]');
  await hold(1500);
  await clickApp("[role=tab]", "Products");
  await hold(1900);
  await clickApp("[role=tab]", "Trend");
  await hold(900);
  await caption("Change the code and save: Scarlit <b>rebuilds by itself</b>");
  const word = await run(`studio.codePos(${editLine}, "line")`);
  await moveTo(word.x, word.y, 900);
  await run("studio.pulse()");
  await run(`studio.select(${editLine}, "line")`);
  await hold(600);
  await run(`studio.type("area")`);
  await hold(300);
  await run(`studio.keys(["Ctrl", "S"], 650)`);
  run("studio.saved()");
  const saved = Date.now();
  writeFileSync(dashboardFile, original.replace(EDIT_FROM, EDIT_TO));
  let rebuilt = 0;
  for (let i = 0; i < 400 && !rebuilt; i++) {
    await sleep(50);
    if (await inApp(`!!document.querySelector('svg[aria-label^="Area chart"]')`)) { rebuilt = Date.now(); }
  }
  if (!rebuilt) { throw new Error("The page did not show the area chart after the edit."); }
  const seconds = ((rebuilt - saved) / 1000).toFixed(1);
  console.log(`save to new page: ${seconds} s`);
  await caption(`Rebuilt and rerun in <b>${seconds} s</b>. The filters stay as they were`);
  await moveTo(1100, 560, 900);
  await hold(2400);
  await caption("Light or dark, your pick");
  await clickApp("#sc-theme");
  await hold(2200);
  await endSegment("1-dashboard");
  writeFileSync(dashboardFile, original);
  stopServer();

  // 2. The loan calculator, dragging sliders.
  await serve("examples/loan");
  await send("Page.navigate", { url: studioUrl });
  await sleep(800);
  await run(`studio.setup(${JSON.stringify({ layout: "browser", url: "http://127.0.0.1:8501/" })})`);
  await sleep(800);
  await waitInApp(`document.querySelectorAll("input[type=range]").length === 3`);
  await sleep(800);
  await startSegment();
  await caption("A loan calculator: <b>drag a slider</b> and everything follows");
  await hold(800);
  await inApp(`(function () { var tiles = document.querySelector(".sc-columns"); window.scrollTo({ top: tiles.getBoundingClientRect().top + window.scrollY - 24, behavior: "smooth" }); })()`);
  await hold(900);
  await drag(0, 9.0, 1500);
  await hold(500);
  await drag(0, 4.0, 1700);
  await hold(700);
  await caption("Pay a little extra each month and see what it saves");
  await drag(2, 900, 1700);
  await hold(1200);
  await clickApp("[role=tab]", "Each year");
  await hold(2200);
  await endSegment("2-loan");
  stopServer();

  // 3. The end card.
  await run(`studio.setup({ layout: "end" })`);
  await run("studio.hideCursor()");
  await startSegment();
  await hold(3500);
  await endSegment("3-end");
} finally {
  writeFileSync(dashboardFile, original);
  stopServer();
  studioServer.close();
  ws.close();
  browser.kill();
}
writeFileSync(join(out, "segments.txt"), segments.join("\n") + "\n");
console.log("done");
process.exit(0);
