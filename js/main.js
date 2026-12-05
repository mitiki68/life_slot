import { Sound } from "./audio.js";
import { createFx, RAINBOW, GOLDS } from "./fx.js";

const $ = id => document.getElementById(id);
const fx = createFx($("fx"));
const names = ["知力", "体力", "お金", "酒癖", "性欲"];
const icons = ["✧", "✚", "◇", "◌", "♡"];
const risk = new Set([3, 4]);
const subjects = ["物理・化学・生物", "衛生", "薬理", "薬剤", "病態・薬物治療", "法規・制度・倫理", "実務"];
const subjectOffset = [0, .018, -.012, .012, 0, .01, .025];
const ranges = [[0, 0], [1, 2], [3, 4], [5, 6], [7, 9], [10, 13], [15, 20]];
const weights = [10, 42, 28, 13, 5, 1.7, .3];
const grades = ["灰", "白", "青", "緑", "赤", "金", "虹"];
const gradeColors = ["#91a5a1", "#ecf5e9", "#9ad9ff", "#8af0ce", "#ff9eac", "#ffe083", "#ffffff"];
const firstNames = ["凛", "陽菜", "結衣", "美月", "葵", "湊", "悠真", "蓮", "千夏", "蒼", "ひかり", "航"];
let S = null, busy = false, toastTimer = 0, examRun = null;

function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
function rand(min, max) { return min + Math.floor(Math.random() * (max - min + 1)); }
function wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
function showToast(text) { const el = $("toast"); el.textContent = text; el.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2200); }
function pop(x, y, tier) {
  const colors = tier === 6 ? RAINBOW : tier >= 5 ? GOLDS : [gradeColors[tier], "#ffffff"];
  const amount = tier === 6 ? 90 : tier === 5 ? 48 : tier >= 4 ? 24 : 12;
  fx.burst(x, y, { n: amount, colors, speed: tier >= 5 ? 560 : 280, life: tier >= 5 ? 1.1 : .65, size: tier >= 5 ? 4 : 2.5 });
  if (tier >= 5) fx.ring(x, y, colors[0], tier === 6 ? 280 : 180, tier === 6 ? 13 : 9);
}
function emblemBurst() {
  const box = $("app").getBoundingClientRect();
  fx.burst(box.width / 2, Math.min(240, box.height * .3), { n: 150, colors: [...GOLDS, ...RAINBOW], speed: 670, life: 1.4, size: 4 });
  fx.ring(box.width / 2, Math.min(240, box.height * .3), "#fff0bb", 350, 16);
  $("app").classList.remove("big-hit"); void $("app").offsetWidth; $("app").classList.add("big-hit");
}
function statChance() {
  const [k, b, m, d, s] = S.stats;
  return clamp(.28 + k * .0042 + b * .0013 + m * .0012 - d * .0016 - s * .0014, .08, .92);
}
function researchChance() {
  const [k, b, m, d, s] = S.stats;
  return clamp(.12 + k * .0044 + b * .0013 + m * .0015 - d * .0017 - s * .0012, .08, .78);
}
function careerChance() {
  const [k, b, m, d, s] = S.stats;
  return clamp(.07 + k * .0027 + b * .0011 + m * .002 - d * .0011 - s * .0009, .08, .58);
}
function promotionChance(stage) {
  const [k, b, m, d, s] = S.stats;
  const stageBase = [.53, .40, .29][stage] ?? .29;
  return clamp(stageBase + k * .0025 + b * .0007 + m * .0014 - d * .0013 - s * .001, .06, .88);
}
function gpa() {
  const k = S.stats[0];
  if (k < 35) return ["GPA 1.0", "基礎づくり"];
  if (k < 55) return ["GPA 2.0", "学習習慣が安定"];
  return ["GPA 3.0", "研究室でも注目"];
}
function currentTerm() {
  if (S.spins < 12) return `大学${Math.floor(S.spins / 2) + 1}年・${S.spins % 2 === 0 ? "前期" : "後期"}`;
  return `社会人${S.spins - 11}年目`;
}
function renderStats() {
  $("statusGrid").innerHTML = names.map((name, i) => `<div class="stat${risk.has(i) ? " risk" : ""}"><div class="stat-top"><span class="stat-name">${icons[i]} ${name}</span><b>${Math.round(S.stats[i])}</b></div><small>${risk.has(i) ? "高いと試験に不利" : "高いと進路に有利"}</small><div class="meter"><i style="width:${clamp(S.stats[i], 0, 100)}%"></i></div></div>`).join("");
  $("gpaChip").innerHTML = `${gpa()[0]} <small>${gpa()[1]}</small>`;
  $("spinCount").textContent = S.spins;
  $("progressBar").style.width = `${Math.min(100, S.spins / 15 * 100)}%`;
  $("semesterLabel").textContent = currentTerm();
  $("trackLabel").textContent = S.spins < 12 ? "PHARMACY SCHOOL" : `CAREER · ${S.careerRank || "薬剤師"}`;
  $("labBadge").textContent = S.lab === "white" ? "✦ ホワイト研究室" : S.lab === "normal" ? "ノーマル研究室" : "一般課程";
  const label = S.spins < 12 ? `大学${Math.floor(S.spins / 2) + 1}年・${S.spins % 2 === 0 ? "前期" : "後期"}` : `社会人${S.spins - 11}年目を回す`;
  $("spinButtonLabel").textContent = S.spins < 12 ? `${label}を回す` : label;
  $("rushBadge").hidden = S.rushTurns <= 0;
  $("slotShell").classList.toggle("rush", S.rushTurns > 0);
  $("app").dataset.rush = S.rushTurns > 0 ? "1" : "0";
  $("reels").innerHTML = names.map((name, i) => `<div class="reel${risk.has(i) ? " risk" : ""}" data-reel="${i}"><span class="reel-symbol">${icons[i]}</span><b class="reel-name">${name}</b><strong class="reel-value">${Math.round(S.stats[i])}</strong><span class="reel-note">${risk.has(i) ? "RISK" : "GROW"}</span></div>`).join("");
  const key = `前期`;
  $("spinBtn").disabled = busy || S.finished || S.spins >= 15;
}
function begin() {
  const inputName = $("playerName").value.trim();
  S = { name: inputName || `${firstNames[rand(0, firstNames.length - 1)]}さん`, stats: [rand(36, 46), rand(35, 46), rand(34, 45), rand(7, 16), rand(8, 18)], spins: 0, rushTurns: 0, lab: null, career: false, careerRank: null, careerStage: 0, finished: false };
  $("studentName").textContent = S.name;
  $("startScreen").hidden = true; $("startScreen").classList.remove("active");
  $("gameScreen").hidden = false; $("gameScreen").classList.add("active");
  Sound.init(); Sound.start(); renderStats(); showToast("薬学部へようこそ");
}
function drawTier(index) {
  const baseValue = S.stats[index];
  let mult = 1 + (S.stats[0] - 40) * .002 + (S.stats[1] - 40) * .001 + (S.stats[2] - 40) * .001 - (S.stats[3] - 12) * .001 - (S.stats[4] - 12) * .0007;
  if (S.rushTurns > 0) mult *= 1.6;
  if (S.lab === "white") mult *= 1.3;
  if (index === 0 && baseValue < 70) mult *= 1.12;
  if (index === 2 && baseValue < 70) mult *= 1.08;
  if (baseValue >= 85) mult *= .6; else if (baseValue >= 70) mult *= .8;
  const ws = weights.map((w, t) => w * Math.pow(clamp(mult, .55, 2.5), t));
  const sum = ws.reduce((a, b) => a + b, 0);
  let r = Math.random() * sum;
  for (let t = 0; t < ws.length; t++) { r -= ws[t]; if (r <= 0) return t; }
  return 0;
}
function checkGate() {
  if (S.spins === 4) return "year2";
  if (S.spins === 8) return "year4";
  if (S.spins === 12) return "national";
  return null;
}
async function spin() {
  if (busy || !S || S.finished || S.spins >= 15) return;
  busy = true; renderStats(); Sound.init(); Sound.press();
  let rushJustStarted = false;
  if (S.rushTurns === 0 && Math.random() < .105) { S.rushTurns = 3; rushJustStarted = true; Sound.rushIn(); }
  const rushThisSpin = S.rushTurns > 0;
  const tiers = names.map((_, i) => drawTier(i));
  const bestTier = Math.max(...tiers);
  if (!rushJustStarted && bestTier >= 5) Sound.reachStart(bestTier === 6);
  else Sound.spinStart(false);
  const reels = [...$("reels").querySelectorAll(".reel")];
  reels.forEach(reel => reel.classList.add("spinning"));
  $("turnMessage").textContent = rushThisSpin ? "星の追い風が吹いている……！" : "学びのリールが回転中……";
  await wait(620);
  let gains = [];
  for (let i = 0; i < reels.length; i++) {
    await wait(115);
    const tier = tiers[i], [lo, hi] = ranges[tier];
    let boost = rushThisSpin ? 1.6 : 1;
    if (S.lab === "white") boost *= 1.3;
    let gain = rand(lo, hi) * boost;
    if (risk.has(i) && S.lab === "white") gain *= 1.12;
    gain = Math.min(100 - S.stats[i], Math.round(gain));
    S.stats[i] = clamp(S.stats[i] + gain, 0, 100); gains.push(gain);
    const reel = reels[i]; reel.classList.remove("spinning"); reel.classList.add("hit");
    reel.classList.toggle("gold", tier === 5); reel.classList.toggle("rainbow", tier === 6);
    reel.querySelector(".reel-value").textContent = Math.round(S.stats[i]);
    reel.querySelector(".reel-note").textContent = gain ? `+${gain} · ${grades[tier]}` : "MAX";
    Sound.stop(tier, i);
    const rect = reel.getBoundingClientRect(), appRect = $("app").getBoundingClientRect();
    if (tier >= 4) pop(rect.left - appRect.left + rect.width / 2, rect.top - appRect.top + rect.height / 2, tier);
  }
  Sound.spinStop(); Sound.reachStop();
  if (bestTier === 6) { Sound.rainbow(); emblemBurst(); }
  else if (bestTier === 5) { Sound.gold(); const box = $("slotShell").getBoundingClientRect(), appBox = $("app").getBoundingClientRect(); fx.ring(box.left - appBox.left + box.width / 2, box.top - appBox.top + box.height / 2, "#ffe394", 260, 15); }
  else if (bestTier >= 4) Sound.yokoku(bestTier);
  if (rushThisSpin) {
    S.rushTurns = Math.max(0, S.rushTurns - 1);
    if (S.rushTurns === 0) Sound.rushEnd(); else if (!rushJustStarted) Sound.rushKeep();
  }
  S.spins++;
  const sum = gains.reduce((a, b) => a + b, 0);
  $("turnMessage").textContent = bestTier === 6 ? "虹の大当たり！ 5つの運命が一気に動いた。" : bestTier === 5 ? "金の大当たり！ 大きく成長した。" : `今期の成長 +${sum}。次の目標へ。`;
  Sound.step(bestTier);
  renderStats();
  await wait(bestTier >= 5 ? 550 : 220);
  const gate = checkGate();
  if (gate) { busy = false; startGate(gate); return; }
  if (S.career && S.spins > 12) { await socialPromotion(); if (S.finished) { busy = false; return; } }
  if (S.spins === 15 && !S.finished) { endCareer(S.careerRank || "薬剤師", "3年間のキャリアルートを走りきった。"); busy = false; return; }
  busy = false; renderStats();
}
function gateLabel(gate) { return gate === "year2" ? "2年次・進級試験" : gate === "year4" ? "4年次・進級試験" : "6年次・薬剤師国家試験"; }
function chanceForSubject(i) {
  const [k, b, m, d, s] = S.stats;
  const riskShift = i === 6 ? -.004 * d - .002 * s : -.0016 * d - .0014 * s;
  const bodyShift = i === 6 ? .0025 * b : .0011 * b;
  const moneyShift = [0, 3, 5].includes(i) ? .0018 * m : .001 * m;
  const labShift = S.lab === "white" ? .025 : 0;
  return clamp(.28 + .0042 * k + bodyShift + moneyShift + riskShift + subjectOffset[i] + labShift, .08, .94);
}
function startGate(gate) {
  examRun = { gate, index: 0, results: [] };
  $("examOverlay").hidden = false;
  Sound.init(); Sound.drum();
  showExam();
}
function showExam() {
  const i = examRun.index, card = $("examCard");
  card.className = "exam-card";
  $("examGate").textContent = gateLabel(examRun.gate);
  $("examIndex").textContent = `${String(i + 1).padStart(2, "0")} / 07`;
  $("examSubject").textContent = subjects[i];
  $("examChance").textContent = `${Math.round(chanceForSubject(i) * 100)}%`;
  $("examOutcome").textContent = "";
  $("examHint").textContent = "能力と運が、今日の結果を決める。";
  $("examButton").disabled = false;
  $("examButton").innerHTML = "<span>試験を受ける</span><i>→</i>";
  examRun.phase = "ready";
}
async function doExam() {
  if (!examRun || busy) return;
  if (examRun.phase === "ready") {
    busy = true; examRun.phase = "rolling";
    const card = $("examCard"); card.classList.add("cracking");
    $("examButton").disabled = true; $("examButton").innerHTML = "<span>採点中……</span><i>✣</i>";
    Sound.drum(); Sound.spinStart(true);
    const duration = Math.random() < .18 ? 1550 : 850;
    await wait(duration); Sound.spinStop();
    const i = examRun.index, p = chanceForSubject(i);
    let passed = Math.random() < p, comeback = false;
    if (!passed && Math.random() < .065) comeback = true;
    if (comeback) {
      card.classList.remove("cracking"); card.classList.add("fail");
      $("examOutcome").textContent = "不可"; $("examHint").textContent = "まだ終わらない……成績開示。";
      Sound.lose(); await wait(750);
      card.classList.remove("fail"); card.classList.add("comeback");
      Sound.cutIn(); await wait(450); Sound.rainbow(); Sound.role(true); emblemBurst();
      $("examOutcome").textContent = "突破"; $("examHint").textContent = "得点上昇！ 採点が見直され、突破へ逆転。";
      passed = true;
    } else if (passed) {
      card.classList.remove("cracking"); card.classList.add("shattered", "pass");
      $("examOutcome").textContent = "突破"; $("examHint").textContent = "壁を打ち破った。科目ボーナスを獲得。";
      Sound.boom(5); Sound.role(true);
      const rect = card.getBoundingClientRect(), appRect = $("app").getBoundingClientRect();
      pop(rect.left - appRect.left + rect.width / 2, rect.top - appRect.top + rect.height / 2, 5);
    } else {
      card.classList.remove("cracking"); card.classList.add("fail");
      $("examOutcome").textContent = "不可"; $("examHint").textContent = "届かなかった……次の科目へ。";
      Sound.lose();
    }
    const reward = passed ? (comeback ? rand(2, 4) : rand(1, 3)) : 0;
    if (reward) S.stats[0] = clamp(S.stats[0] + reward, 0, 100);
    examRun.results.push({ subject: subjects[i], passed, comeback, reward });
    examRun.phase = "revealed"; $("examButton").disabled = false;
    $("examButton").innerHTML = `<span>${i === 6 ? "結果一覧へ" : "次の科目へ"}</span><i>→</i>`;
    busy = false;
  } else if (examRun.phase === "revealed") {
    if (examRun.index < 6) { examRun.index++; showExam(); }
    else { closeGate(); }
  }
}
function closeGate() {
  const passed = examRun.results.filter(r => r.passed).length;
  $("examOverlay").hidden = true;
  $("summaryOverlay").hidden = false;
  const isNational = examRun.gate === "national";
  $("summaryKicker").textContent = isNational ? "NATIONAL EXAM" : "SEMESTER GATE";
  $("summaryTitle").textContent = isNational ? "国家試験 結果発表" : "進級試験 結果発表";
  $("summaryLine").textContent = `${passed} / 7 科目突破${passed >= 4 ? "。次のステージへ進める。" : "。4科目に届かなかった。"}`;
  $("subjectList").innerHTML = examRun.results.map((r, i) => `<li class="${r.passed ? "pass" : "fail"}"><span class="subject-name"><span class="mini-seal">${r.passed ? "✣" : "·"}</span>${r.subject}</span><b>${r.passed ? "突破" : "不可"}${r.comeback ? " ✦" : ""}</b></li>`).join("");
  const bonus = examRun.results.reduce((a, r) => a + r.reward, 0);
  $("summaryBonus").textContent = bonus ? `科目ボーナス　知力 +${bonus}` : "今回の科目ボーナスはなし";
  const canContinue = passed >= 4;
  $("summaryButton").disabled = false;
  $("summaryButton").innerHTML = `<span>${canContinue ? (isNational ? "進路判定へ" : "次の学期へ") : "結果を見る"}</span><i>→</i>`;
  $("summaryButton").onclick = () => {
    $("summaryOverlay").hidden = true;
    if (!canContinue) { endCareer(isNational ? "国家試験で足止め" : "進級試験で足止め", "科目の壁を越えきれず、今回はここで終了。次の挑戦で巻き返そう。"); return; }
    if (examRun.gate === "year2") showLabAssignment();
    else if (examRun.gate === "national") decideCareer();
    else { showToast("進級決定！ 次の学年へ"); renderStats(); }
  };
  Sound.call();
}
function showLabAssignment() {
  const p = researchChance(), white = Math.random() < p;
  S.lab = white ? "white" : "normal";
  $("choiceOverlay").hidden = false;
  $("choiceKicker").textContent = "LABORATORY ASSIGNMENT";
  $("choiceTitle").textContent = "研究室の配属";
  $("choiceCopy").textContent = `現在のステータスから配属先を判定。ホワイト研究室の目安 ${Math.round(p * 100)}%。`;
  const card = $("choiceCard"); card.className = `choice-card${white ? " white" : ""}`;
  if (white) {
    card.innerHTML = `<b>✦ ホワイト研究室 ✦</b><span>研究も生活も、すべてが濃くなる環境。<br>良い能力が伸びやすく、酒癖・性欲も上がりやすい。ハイリスク・ハイリターン。</span>`;
    Sound.forkIn(); emblemBurst();
  } else {
    card.innerHTML = `<b>ノーマル研究室</b><span>自分のペースで学びを積み重ねる環境。<br>能力は着実に伸びていく。</span>`;
    Sound.pick();
  }
  $("choiceButton").onclick = () => { $("choiceOverlay").hidden = true; renderStats(); };
}
function decideCareer() {
  const p = careerChance(), opens = Math.random() < p;
  if (!opens) { endCareer("薬剤師として卒業", "国家試験を突破。薬剤師としての道へ。学び続けた6年間が、これからの仕事を支える。"); return; }
  S.career = true; S.careerRank = "助教授"; S.spins = 12;
  $("choiceOverlay").hidden = false;
  $("choiceKicker").textContent = "CAREER PATH UNLOCKED";
  $("choiceTitle").textContent = "研究職ルートへ";
  $("choiceCopy").textContent = `国家試験後の能力で追加ルートが開いた。進出期待度 ${Math.round(p * 100)}%。`;
  const card = $("choiceCard"); card.className = "choice-card white";
  card.innerHTML = `<b>助教授からスタート</b><span>社会人3年間、能力と運で昇進を目指す。<br>助教授 → 准教授 → 教授 → 薬剤部部長</span>`;
  Sound.forkIn(); emblemBurst();
  $("choiceButton").onclick = () => { $("choiceOverlay").hidden = true; renderStats(); };
}
async function socialPromotion() {
  const stage = S.spins - 13;
  const p = promotionChance(stage);
  await wait(360);
  const next = ["准教授", "教授", "薬剤部部長"][stage];
  if (Math.random() < p) {
    S.careerRank = next; Sound.rainbow(); Sound.call(); emblemBurst();
    showToast(`${next}へ昇進！`);
    if (next === "薬剤部部長") { endCareer(next, "教授からさらに一歩。薬剤部部長として、薬剤師人生のゴールへ到達！"); return; }
    await wait(650);
    const card = $("choiceCard"); card.className = "choice-card white";
    $("choiceOverlay").hidden = false;
    $("choiceKicker").textContent = "PROMOTION RECORD";
    $("choiceTitle").textContent = "昇進決定";
    $("choiceCopy").textContent = `昇進確率 ${Math.round(p * 100)}%。社会人${S.spins - 12}年目の記録。`;
    card.innerHTML = `<b>✦ ${next} ✦</b><span>次のキャリアステップへ。<br>昇進するほど、求められる力も大きくなる。</span>`;
    $("choiceButton").onclick = () => { $("choiceOverlay").hidden = true; renderStats(); };
  } else {
    Sound.lose(); endCareer(S.careerRank, `昇進確率 ${Math.round(p * 100)}%の壁に届かなかった。それでも${S.careerRank}まで歩んだキャリアは、立派なゴール。`);
  }
}
function endCareer(title, copy) {
  if (!S || S.finished) return;
  S.finished = true; busy = false; Sound.stopAll();
  $("gameScreen").hidden = true; $("gameScreen").classList.remove("active");
  $("resultScreen").hidden = false; $("resultScreen").classList.add("active");
  $("endTitle").textContent = title; $("endCopy").textContent = copy;
  $("careerCard").innerHTML = `<span class="micro">${S.name} · ${S.spins} SPINS</span><br>${title}`;
  $("finalStats").innerHTML = names.map((n, i) => `<div><small>${n}</small><b>${Math.round(S.stats[i])}</b></div>`).join("");
  $("endMark").textContent = title === "薬剤部部長" ? "✣" : title.includes("足止め") ? "…" : "Rx";
  if (!title.includes("足止め")) { Sound.retire(); if (title === "薬剤部部長") emblemBurst(); }
}
function onSound() { Sound.init(); const muted = Sound.toggle(); $("soundBtn").innerHTML = muted ? "♫ <span>音 OFF</span>" : "♫ <span>音 ON</span>"; }

$("startBtn").addEventListener("click", begin);
$("spinBtn").addEventListener("click", spin);
$("examButton").addEventListener("click", doExam);
$("soundBtn").addEventListener("click", onSound);
$("restartBtn").addEventListener("click", () => { Sound.stopAll(); $("resultScreen").hidden = true; $("resultScreen").classList.remove("active"); $("startScreen").hidden = false; $("startScreen").classList.add("active"); $("playerName").value = ""; });
$("startBtn").addEventListener("pointerdown", () => Sound.init(), { once: true });
$("examButton").addEventListener("pointerdown", () => Sound.init(), { once: true });
$("spinBtn").addEventListener("pointerdown", () => Sound.init(), { once: true });
$("choiceButton").addEventListener("pointerdown", () => Sound.init(), { once: true });
window.addEventListener("resize", () => fx.resize());

