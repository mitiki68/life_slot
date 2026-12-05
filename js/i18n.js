// 表示する言語を決めて、文を言語ごとに置き換える(2026-12-01)
// 日本語のときは何も置き換えない(画面の日本語は元のまま)。計算(engine.js)は日本語の文を返すので、表示する直前にここで訳す。
//   言語の決め方: アドレスの ?lang= → 本人が選んだ言語(端末に記憶) → ブラウザの言語(ja/ko/zh) → それ以外は英語。
//   ただしブラウザの言語が英語などでも、端末の時間帯が日本なら日本語にする(英語設定の iPhone を使う日本人に日本語を出すため)。
export const LANGS = ["ja", "en", "ko", "zh"];
export const LANG_NAMES = { ja: "日本語", en: "English", ko: "한국어", zh: "繁體中文" };
export const HTML_LANG = { ja: "ja", en: "en", ko: "ko", zh: "zh-Hant" };
const KEY = "cs_lang";

export function detectLang({ query = null, stored = null, languages = [], timeZone = "" } = {}) {
  if (LANGS.includes(query)) return query;
  if (LANGS.includes(stored)) return stored;
  let first = null;
  for (const raw of languages) {
    const l = String(raw || "").toLowerCase();
    const k = l.startsWith("ja") ? "ja" : l.startsWith("ko") ? "ko" : l.startsWith("zh") ? "zh" : l.startsWith("en") ? "en" : null;
    if (k) { first = k; break; }
  }
  if (first === "ja" || first === "ko" || first === "zh") return first;
  return timeZone === "Asia/Tokyo" ? "ja" : "en";
}

const inBrowser = typeof window !== "undefined" && typeof document !== "undefined";
function browserLang() {
  let query = null, stored = null, timeZone = "";
  try { query = new URLSearchParams(location.search).get("lang"); } catch { /* なし */ }
  try { stored = JSON.parse(localStorage.getItem(KEY)); } catch { /* なし */ }
  try { timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { /* なし */ }
  const languages = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]).filter(Boolean);
  return detectLang({ query, stored, languages, timeZone });
}
export const LANG = inBrowser ? browserLang() : "ja";
export const IS_JA = LANG === "ja";
// 日本語以外のときだけ、その言語の文の表を読む(日本語の人は余分なファイルを読まない)
export const PACK = IS_JA ? null : (await import(`./lang/${LANG}.js`)).default;

export function setLang(lang) {
  try { localStorage.setItem(KEY, JSON.stringify(lang)); } catch { /* 保存できなくても今回は切り替える */ }
  const u = new URL(location.href); u.searchParams.delete("lang"); location.replace(u.toString());
}

const fill = (s, p) => p ? String(s).replace(/\{(\w+)\}/g, (_, k) => p[k] ?? "") : s;
// 画面の文(main.js などに書いてある日本語)。日本語の文そのものを鍵にして引く
export function t(ja, p) { return fill(PACK ? (PACK.ui[ja] ?? ja) : ja, p); }

/* ---------- 計算が返す日本語の文を訳す ---------- */
// 形の決まった文(数字が入るもの)。訳し方は言語ごとの fmt[名前] が持つ
export const RULES = [
  ["yearCollege", /^大学(\d+)年$/],
  ["yearCorp", /^(社会人|独立リーグ)(\d+)年目$/],
  ["benchPit", /^(\d+)試合 (\d+)回 (?:(\d+)失点|無失点)$/],
  ["pinch", /^代打で(\d+)打数(\d+)安打$/],
  ["gamesWL", /^(メジャー )?(\d+)試合 (\d+)勝(\d+)敗(?:(\d+)S)? 防御率([\d.]+)$/],
  ["tourBat", /^(\d+)試合 打率([.\d]+) (\d+)本$/],
  ["proBat", /^(メジャー |マイナー |二軍 |育成 )?打率([.\d]+) (\d+)本 (\d+)打点(?: (\d+)盗塁)?$/],
  ["proSP", /^(メジャー )?(\d+)勝(\d+)敗 防御率([\d.]+)$/],
  ["farmBat", /^(マイナー |二軍 |育成 )打率([.\d]+) (\d+)本$/],
  ["farmPit", /^(マイナー |二軍 |育成 )防御率([\d.]+)$/],
  ["histCol", /^4年間 (.+)$/],
  ["histCorp", /^(\d+)年 (通算.+)$/],
  ["shortPit", /^通算(\d+)勝 防御率([\d.]+|---)$/],
  ["shortBat", /^通算打率([.\d]+|---) (\d+)本$/],
  ["draftRow", /^(育成)?(\d+)位 (.+)$/],
  ["proRow", /^(\d+)年 (\d+)歳で引退$/],
  ["uniform", /^背番号(\d+)$/],
  ["games", /^(日米|一軍)([\d,]+)試合$/],
  ["titleTimes", /^(.+)×(\d+)$/],
];
// pack: 言語の表。見つからない文は onMiss に渡し(確かめる道具が使う)、元の日本語をそのまま返す
export function translate(pack, s, onMiss) {
  if (!pack || s == null || s === "") return s;
  const str = String(s);
  if (pack.words[str] != null) return pack.words[str];
  if (pack.histLabel && pack.histLabel[str] != null) return pack.histLabel[str];
  if (/^[\d.,\s-]+$/.test(str)) return str;   // 数字だけ
  const sub = x => translate(pack, x, onMiss);
  for (const [name, re] of RULES) {
    const m = str.match(re);
    if (m && pack.fmt[name]) { const out = pack.fmt[name](m, sub); if (out != null) return out; }
  }
  if (onMiss) onMiss(str);
  return str;
}
export function tr(s) { return PACK ? translate(PACK, s) : s; }
// 経歴の札(小6・高卒など)は狭いので、短い言い方を先に使う
export function trShort(s) { return PACK && PACK.histLabel && PACK.histLabel[s] != null ? PACK.histLabel[s] : tr(s); }
// 文字の見た目の幅(漢字・かな・ハングル=1、英字や数字=0.55)。称号や演出の文字の大きさを決めるのに使う(日本語のときは使わない)
export function visualLen(s) { let n = 0; for (const ch of String(s)) n += /[　-鿿가-힯＀-￯]/.test(ch) ? 1 : 0.55; return n; }
