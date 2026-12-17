const GRAMS_PER_TROY_OUNCE = 31.1034768;
const GRAMS_PER_TOLA = 11.6638038;
const USD_TO_BHD = 0.376; // Bahraini dinar is pegged to the US dollar
const KARATS = [24, 22, 21, 18];
// Estimated Bahrain shop board rate as a multiple of spot, based on
// published jeweller board rates vs spot (checked Dec 2026). Estimate only.
const BOARD_FACTOR = { 24: 1.015, 22: 1.037, 21: 1.037, 18: 1.024 };
const HISTORY_KEY = "gold-tracker-history-v1";
const ALERT_KEY = "gold-tracker-alert-22k";

let spotUsdPerOunce = null;
let silverUsdPerOunce = null;
let lang = "en";
let alertFired = false;

const $ = (id) => document.getElementById(id);
const t = (en, ur) => (lang === "ur" ? ur : en);
const money = (value, currency) =>
  new Intl.NumberFormat(lang === "ur" ? "ur-PK" : "en-BH", {
    style: "currency", currency, maximumFractionDigits: currency === "BHD" ? 3 : 2,
  }).format(value);

function bhdPerGram(karat) {
  if (!spotUsdPerOunce) return null;
  return (spotUsdPerOunce / GRAMS_PER_TROY_OUNCE) * USD_TO_BHD * (karat / 24);
}

function render() {
  if (!spotUsdPerOunce) return;
  $("ouncePrice").textContent = money(spotUsdPerOunce, "USD");
  $("gramPrice").textContent = money(spotUsdPerOunce / GRAMS_PER_TROY_OUNCE, "USD");
  $("tolaPrice").textContent = money(bhdPerGram(24) * GRAMS_PER_TOLA, "BHD");
  $("karatGrid").innerHTML = KARATS.map((k) => `
    <article class="karat">
      <b>${k}K</b>
      <div class="bd">${money(bhdPerGram(k), "BHD")}</div>
      <div class="muted">${t("per gram", "فی گرام")}</div>
      <div class="muted small">${money(bhdPerGram(k) * GRAMS_PER_TOLA, "BHD")} ${t("per tola", "فی تولہ")}</div>
      <div class="board">${t("Shop board est.", "دکان بورڈ تقریباً")} ${money(bhdPerGram(k) * BOARD_FACTOR[k], "BHD")}/${t("g", "گرام")}</div>
    </article>`).join("");
  if (silverUsdPerOunce) {
    $("silverPrice").textContent = `${money(silverUsdPerOunce, "USD")} / oz`;
    const bdGram = (silverUsdPerOunce / GRAMS_PER_TROY_OUNCE) * USD_TO_BHD;
    $("silverGram").textContent = `${money(bdGram, "BHD")} ${t("per gram", "فی گرام")}`;
  }
  calculate();
  checkAlert();
  drawChart();
}

function calculate() {
  const grams = parseFloat($("grams").value) || 0;
  const karat = parseInt($("karat").value, 10);
  const making = parseFloat($("making").value) || 0;
  const perGram = bhdPerGram(karat);
  if (perGram === null) { $("calcResult").textContent = "—"; return; }
  const spotValue = perGram * grams;
  const makingAmt = spotValue * making / 100;
  const vatAmt = $("vat").checked ? (spotValue + makingAmt) * 0.10 : 0;
  const total = spotValue + makingAmt + vatAmt;
  $("calcResult").textContent = money(total, "BHD");
  $("calcDetail").textContent =
    `${t("Spot value", "اسپاٹ قیمت")}: ${money(spotValue, "BHD")}` +
    (making ? ` · ${t("Making charge", "بنائی")}: ${money(makingAmt, "BHD")}` : "") +
    (vatAmt ? ` · VAT 10%: ${money(vatAmt, "BHD")}` : "") +
    ` · ${(grams / GRAMS_PER_TOLA).toFixed(3)} ${t("tola", "تولہ")}`;
}

/* --- history stored on this device --- */
function loadHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch { return []; }
}
function recordHistory() {
  if (!spotUsdPerOunce) return;
  const history = loadHistory();
  const last = history[history.length - 1];
  const now = Date.now();
  if (!last || now - last.ts > 5 * 60_000 || last.price !== spotUsdPerOunce) {
    history.push({ ts: now, price: spotUsdPerOunce });
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(-500)));
  }
}
function drawChart() {
  const canvas = $("chart");
  const history = loadHistory();
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (history.length < 2) {
    $("chartNote").textContent = t(
      "Your chart builds up as you visit — come back later to see the trend.",
      "چارٹ آپ کی وزٹس کے ساتھ بنتا جائے گا — رجحان دیکھنے کے لیے بعد میں دوبارہ آئیں۔");
    return;
  }
  const prices = history.map((h) => h.price);
  const min = Math.min(...prices), max = Math.max(...prices);
  const pad = (max - min) * 0.1 || 1;
  const x = (i) => 30 + (i / (history.length - 1)) * (canvas.width - 60);
  const y = (p) => canvas.height - 30 - ((p - (min - pad)) / ((max + pad) - (min - pad))) * (canvas.height - 60);
  ctx.strokeStyle = "#e8b84b"; ctx.lineWidth = 3; ctx.beginPath();
  history.forEach((h, i) => (i ? ctx.lineTo(x(i), y(h.price)) : ctx.moveTo(x(i), y(h.price))));
  ctx.stroke();
  ctx.fillStyle = "#b8ad97"; ctx.font = "14px system-ui";
  ctx.fillText(money(max, "USD"), 30, 20);
  ctx.fillText(money(min, "USD"), 30, canvas.height - 8);
  const first = history[0].price, lastP = prices[prices.length - 1];
  const pct = ((lastP - first) / first) * 100;
  $("chartNote").textContent =
    `${t("Change since first recorded visit", "پہلی ریکارڈ شدہ وزٹ سے تبدیلی")}: ${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`;
}

/* --- price alert (while page is open) --- */
function checkAlert() {
  const target = parseFloat(localStorage.getItem(ALERT_KEY));
  const current = bhdPerGram(22);
  if (!target || current === null) return;
  $("alertStatus").textContent =
    `${t("Alert set", "الرٹ لگا ہے")}: 22K ≤ ${money(target, "BHD")} · ${t("Now", "ابھی")}: ${money(current, "BHD")}`;
  if (current <= target && !alertFired) {
    alertFired = true;
    const msg = `🥇 22K ${money(current, "BHD")}/${t("gram", "گرام")} — ${t("your target reached!", "آپ کا ہدف پورا ہو گیا!")}`;
    $("alertStatus").textContent = msg;
    if ("Notification" in window && Notification.permission === "granted") new Notification("Gold Tracker", { body: msg });
    else alert(msg);
  }
  if (current > target) alertFired = false;
}
$("alertBtn").addEventListener("click", async () => {
  const target = parseFloat($("alertTarget").value);
  if (!target) return;
  localStorage.setItem(ALERT_KEY, String(target));
  alertFired = false;
  if ("Notification" in window && Notification.permission === "default") {
    try { await Notification.requestPermission(); } catch { /* in-page alert still works */ }
  }
  checkAlert();
});
$("alertClear").addEventListener("click", () => {
  localStorage.removeItem(ALERT_KEY);
  $("alertStatus").textContent = "";
});

/* --- share --- */
$("shareBtn").addEventListener("click", async () => {
  if (!spotUsdPerOunce) return;
  const lines = KARATS.map((k) => `${k}K: ${money(bhdPerGram(k), "BHD")}/${t("gram", "گرام")}`).join("\n");
  const text = `🥇 ${t("Gold price in Bahrain", "بحرین میں سونے کی قیمت")}\n${money(spotUsdPerOunce, "USD")}/oz\n${lines}\n${location.href}`;
  if (navigator.share) { try { await navigator.share({ title: "Bahrain Gold Tracker", text }); } catch { /* user cancelled */ } }
  else { await navigator.clipboard.writeText(text); $("shareBtn").textContent = t("Copied!", "کاپی ہو گیا!"); }
});

/* --- data --- */
async function fetchPrice(symbol) {
  const res = await fetch(`https://api.gold-api.com/price/${symbol}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const price = Number(data.price);
  if (!Number.isFinite(price)) throw new Error("Bad price");
  return { price, updatedAt: data.updatedAt };
}

async function loadPrice() {
  $("updated").textContent = t("Loading…", "لوڈ ہو رہا ہے…");
  try {
    const [gold, silver] = await Promise.allSettled([fetchPrice("XAU"), fetchPrice("XAG")]);
    if (gold.status !== "fulfilled") throw gold.reason;
    spotUsdPerOunce = gold.value.price;
    if (silver.status === "fulfilled") silverUsdPerOunce = silver.value.price;
    const when = gold.value.updatedAt ? new Date(gold.value.updatedAt) : new Date();
    $("updated").textContent =
      `${t("Updated", "اپڈیٹ")}: ${when.toLocaleString(lang === "ur" ? "ur-PK" : "en-BH", { timeZone: "Asia/Bahrain" })} (${t("Bahrain", "بحرین")})`;
    recordHistory();
    render();
  } catch {
    $("updated").textContent = t(
      "Could not load the price. Please try Refresh.",
      "قیمت لوڈ نہیں ہو سکی۔ دوبارہ کوشش کریں۔");
  }
}

$("refreshBtn").addEventListener("click", loadPrice);
["grams", "making", "vat"].forEach((id) => { $(id).addEventListener("input", calculate); $(id).addEventListener("change", calculate); });
$("karat").addEventListener("change", calculate);
$("langBtn").addEventListener("click", () => {
  lang = lang === "en" ? "ur" : "en";
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
  $("langBtn").textContent = lang === "en" ? "اردو" : "English";
  document.querySelectorAll("[data-en]").forEach((el) => { el.textContent = el.dataset[lang]; });
  render();
});

const savedAlert = localStorage.getItem(ALERT_KEY);
if (savedAlert) $("alertTarget").value = savedAlert;

loadPrice();
setInterval(loadPrice, 60_000);
