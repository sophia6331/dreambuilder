// ============================================================
//  官網方案介紹頁｜建置程式
//  用法：node build.mjs   →  產生 dist/index.html（把 dist 資料夾部署出去即可）
// ============================================================

// ───────── ① 通關問題與答案（只改這裡）─────────
const QUESTION = "Sophia 哪一年出生？";
const ANSWER   = process.env.GATE_ANSWER || "1990";   // 也可在 Vercel 的環境變數設定 GATE_ANSWER，答案就不會留在程式碼裡

// ───────── ② 輸錯幾次要等、等幾分鐘 ─────────
const MAX_TRIES    = 3;
const LOCK_MINUTES = 10;

// ───────── ③ 隱藏／顯示的段落 ─────────
const SHOW_FEATURE_TABLE = false;   // 功能總表（目前隱藏）
const SHOW_AI_SECTION    = false;   // AI 小助理加值段落（目前隱藏）

// ───────── ④ 素材（放進 src/assets，有檔案就自動換上）─────────
//  官網畫面.png        主視覺後面那張前台截圖
//  官網畫面(全).png    「看看其他人的網站」卡牌裡，可捲動的前台長截圖
//  沒有檔案時，用示意圖代替
// ============================================================

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { pbkdf2Sync, randomBytes, createCipheriv } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const src = (p) => join(root, "src", p);
const read = (p) => readFileSync(src(p), "utf8");
const norm = (s) => String(s).normalize("NFKC").replace(/\s+/g, "").toLowerCase();
const mimeOf = (n) => (/\.png$/i.test(n) ? "image/png" : /\.webp$/i.test(n) ? "image/webp" : "image/jpeg");
const dataUri = (file, mime) => `data:${mime || mimeOf(file)};base64,${readFileSync(src(file)).toString("base64")}`;
const pick = (names) => names.find((n) => existsSync(src(`assets/${n}`)));

// ---- 閃爍小圖示（固定亂數種子，每次 build 位置都一樣）----
const COLORS = ["#F4B66A", "#F2A5BA", "#8FBFE8", "#9ED8BC", "#B7A3E3"];
const SHAPES = {
  star: '<svg viewBox="0 0 24 24"><path d="M12 0C13 7 17 11 24 12C17 13 13 17 12 24C11 17 7 13 0 12C7 11 11 7 12 0Z"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.7 4.5 6.4 4.5c2.1 0 3.8 1.2 5.6 3.3 1.8-2.1 3.5-3.3 5.6-3.3 3.7 0 5.5 3.9 4 7.3C19.5 16.4 12 21 12 21z"/></svg>',
};
function rng(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function tw(left, top, size, color, shape, dur, delay) {
  const inner = shape === "dot" ? "" : SHAPES[shape];
  return `<i class="tw${shape === "dot" ? " dot" : ""}" style="left:${left};top:${top};--sz:${size}px;--c:${color};--d:${dur}s;--dl:${delay}s">${inner}</i>`;
}
function scatter(n, seed) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const shape = i % 5 === 0 ? "heart" : i % 3 === 0 ? "dot" : "star";
    const size = shape === "dot" ? 6 + Math.round(r() * 6) : 12 + Math.round(r() * 16);
    out.push(tw(`${(r() * 96 + 1).toFixed(1)}%`, `${(r() * 94 + 2).toFixed(1)}%`, size, COLORS[Math.floor(r() * COLORS.length)], shape, (2.2 + r() * 2.6).toFixed(1), (r() * 3).toFixed(1)));
  }
  return out.join("");
}
const portraitSparks = [
  tw("272px", "14px", 40, "#F4B66A", "star", 3.2, 0),
  tw("12px", "270px", 24, "#8FBFE8", "star", 2.6, 0.8),
  tw("292px", "150px", 16, "#F2A5BA", "heart", 3.6, 1.4),
  tw("44px", "34px", 16, "#9ED8BC", "star", 2.9, 0.4),
  tw("300px", "250px", 10, "#B7A3E3", "dot", 2.4, 1.1),
  tw("4px", "150px", 10, "#F4B66A", "dot", 3.1, 0.6),
].join("");
const SPARK = { hero: scatter(26, 7), about: scatter(18, 21), gate: scatter(24, 3), portrait: portraitSparks };

// ---- 組合內容 ----
let css = read("style.css").replace("{{TITLE_FONT}}", readFileSync(src("assets/title-font.woff2.b64"), "utf8").trim());
const PAT = css.match(/--pat:(url\("[^"]+"\));/)[1];
let body = read("content.html");

for (const [name, on] of Object.entries({ SHOW_FEATURE_TABLE, SHOW_AI_SECTION })) {
  body = body.replace(new RegExp(`<!--IF:${name}-->([\\s\\S]*?)<!--/IF:${name}-->`, "g"), on ? "$1" : "");
}

// 前台截圖（真實截圖優先，沒有就用示意圖）
const heroImg = pick(["官網畫面.png", "front-hero.png", "front-hero.jpg", "front-hero.webp"]);
const fullImg = pick(["官網畫面(全).png", "官網畫面（全）.png", "front-full.png", "front-full.jpg", "front-full.webp"]);
const mock = read("mock-front.html");
const FRONT_HERO = heroImg ? `<img src="${dataUri("assets/" + heroImg)}" alt="">` : mock;
const FRONT_FULL = fullImg ? `<img src="${dataUri("assets/" + fullImg)}" alt="前台首頁完整畫面">` : mock;

body = body
  .replaceAll("{{ADMIN}}", dataUri("assets/admin.webp"))
  .replaceAll("{{SOPHIA}}", dataUri("assets/sophia-cut.webp"))
  .replaceAll("{{INSTAGRAM}}", read("instagram.html"))
  .replaceAll("{{FRONT_HERO}}", () => FRONT_HERO)
  .replaceAll("{{FRONT_FULL}}", () => FRONT_FULL);
for (const k of Object.keys(SPARK)) body = body.replaceAll(`{{SPARK:${k}}}`, SPARK[k]);

const plain = `<style>${css}</style>${body}`;

// ---- 加密（答案就是金鑰；沒有答案，內容根本不在檔案裡）----
const ITER = 600000;
const salt = randomBytes(16);
const iv = randomBytes(12);
const key = pbkdf2Sync(norm(ANSWER), salt, ITER, 32, "sha256");
const cipher = createCipheriv("aes-256-gcm", key, iv);
const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final(), cipher.getAuthTag()]);

const payload = JSON.stringify({
  q: QUESTION, t: MAX_TRIES, l: LOCK_MINUTES, n: ITER,
  s: salt.toString("base64"), i: iv.toString("base64"), c: enc.toString("base64"),
}).replaceAll("<", "\\u003c");

const html = read("shell.html")
  .replace("{{PAT}}", () => PAT)
  .replace("{{SPARK:gate}}", () => SPARK.gate)
  .replace("{{PAYLOAD}}", () => payload);
mkdirSync(join(root, "dist"), { recursive: true });
writeFileSync(join(root, "dist/index.html"), html);
console.log(`完成：dist/index.html（${(html.length / 1024).toFixed(0)} KB）`);
console.log(`問題：${QUESTION}`);
console.log(`功能總表：${SHOW_FEATURE_TABLE ? "顯示" : "隱藏"}　AI 段落：${SHOW_AI_SECTION ? "顯示" : "隱藏"}`);
console.log(`主視覺前台圖：${heroImg || "示意圖"}　卡牌前台長圖：${fullImg || "示意圖"}`);
if (html.length > 4 * 1024 * 1024) console.log("提醒：檔案超過 4MB，建議把截圖壓小一點");
