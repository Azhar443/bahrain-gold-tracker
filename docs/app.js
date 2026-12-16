const GRAMS_PER_TROY_OUNCE = 31.1034768;
const USD_TO_BHD = 0.376; // Bahraini dinar is pegged to the US dollar
const KARATS = [24, 22, 21, 18];

let spotUsdPerOunce = null;
let lang = "en";

const $ = (id) => document.getElementById(id);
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
  $("karatGrid").innerHTML = KARATS.map((k) => `
    <article class="karat">
      <b>${k}K</b>
      <div class="bd">${money(bhdPerGram(k), "BHD")}</div>
      <div class="muted">${lang === "ur" ? "فی گرام" : "per gram"}</div>
    </article>`).join("");
  calculate();
}

function calculate() {
  const grams = parseFloat($("grams").value) || 0;
  const karat = parseInt($("karat").value, 10);
  const perGram = bhdPerGram(karat);
  $("calcResult").textContent = perGram === null ? "—" : money(perGram * grams, "BHD");
}

async function loadPrice() {
  $("updated").textContent = lang === "ur" ? "لوڈ ہو رہا ہے…" : "Loading…";
  try {
    const res = await fetch("https://api.gold-api.com/price/XAU", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    spotUsdPerOunce = Number(data.price);
    if (!Number.isFinite(spotUsdPerOunce)) throw new Error("Bad price");
    const when = data.updatedAt ? new Date(data.updatedAt) : new Date();
    $("updated").textContent =
      `${lang === "ur" ? "اپڈیٹ" : "Updated"}: ${when.toLocaleString(lang === "ur" ? "ur-PK" : "en-BH", { timeZone: "Asia/Bahrain" })} (Bahrain)`;
    render();
  } catch (err) {
    $("updated").textContent = lang === "ur"
      ? "قیمت لوڈ نہیں ہو سکی۔ دوبارہ کوشش کریں۔"
      : "Could not load the price. Please try Refresh.";
  }
}

$("refreshBtn").addEventListener("click", loadPrice);
$("grams").addEventListener("input", calculate);
$("karat").addEventListener("change", calculate);
$("langBtn").addEventListener("click", () => {
  lang = lang === "en" ? "ur" : "en";
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
  $("langBtn").textContent = lang === "en" ? "اردو" : "English";
  document.querySelectorAll("[data-en]").forEach((el) => { el.textContent = el.dataset[lang]; });
  render();
});

loadPrice();
setInterval(loadPrice, 60_000);
