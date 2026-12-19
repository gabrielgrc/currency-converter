// Live rates: AwesomeAPI (no key needed, answers cached for 1 minute).
const LIVE_URL =
  "https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL";
// Fallback: ExchangeRate-API (new rates once a day).
const DAILY_URL = "https://api.exchangerate-api.com/v4/latest/USD";

const REFRESH_MS = 60 * 1000;
const QUOTA_PAUSE_MS = 10 * 60 * 1000; // wait longer after "quota exceeded"
const REQUEST_TIMEOUT_MS = 10 * 1000;
const OLD_QUOTE_MS = 30 * 60 * 1000;
const MAX_SAVED_AGE_MS = 24 * 60 * 60 * 1000;
const STORAGE_KEY = "currency-converter-rates";

const CURRENCY_NAMES = {
  BRL: "Brazilian real",
  USD: "US dollar",
  EUR: "Euro",
};
const PAIRS = [
  ["USD", "BRL"],
  ["EUR", "BRL"],
  ["EUR", "USD"],
];

const el = (id) => document.getElementById(id);
const sides = {
  from: { select: el("from-currency"), input: el("from-amount") },
  to: { select: el("to-currency"), input: el("to-amount") },
};

// rates = {
//   source: "live" | "daily",
//   inBrl: { BRL: 1, USD: 5.73, EUR: 6.14 },  value of one unit in reais
//   fetchedAt: ms,  when this page received the rates
//   quotedAt: ms,   when the market/provider produced them
// }
let rates = null;
let lastEditedSide = "from";
let lastRefreshFailed = false;
let isRefreshing = false;
let waitStartedAt = Date.now();
let nextRefreshAt = Date.now();

/* ---------- Numbers ---------- */

const decimalSeparator = (1.5).toLocaleString().includes(",") ? "," : ".";

// Accepts "1234.56", "1,234.56" and "1.234,56". Returns null when invalid.
function parseAmount(text) {
  const clean = text.replace(/\s/g, "");
  if (!/^[\d.,]+$/.test(clean) || !/\d/.test(clean)) return null;

  const separators = clean.match(/[.,]/g) || [];
  let decimalIndex = -1;

  if (separators.length > 0) {
    const last = separators[separators.length - 1];
    const lastIndex = clean.lastIndexOf(last);
    const isRepeated = separators.filter((s) => s === last).length > 1;
    // "1.000" is one thousand where "." groups digits, and one where it doesn't.
    const isGrouping =
      separators.length === 1 &&
      last !== decimalSeparator &&
      /^[1-9]\d{0,2}[.,]\d{3}$/.test(clean);
    if (!isRepeated && !isGrouping) decimalIndex = lastIndex;
  }

  if (decimalIndex === -1) return Number(clean.replace(/[.,]/g, ""));
  const whole = clean.slice(0, decimalIndex).replace(/[.,]/g, "");
  return Number(`${whole || 0}.${clean.slice(decimalIndex + 1) || 0}`);
}

function formatAmount(value) {
  // Very small results keep two meaningful digits instead of showing 0.00.
  if (value > 0 && value < 0.01) {
    return value.toLocaleString(undefined, { maximumSignificantDigits: 2 });
  }
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

const formatRate = (value) =>
  value.toLocaleString(undefined, {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  });

function getRate(from, to, source = rates) {
  return source.inBrl[from] / source.inBrl[to];
}

/* ---------- Dates ---------- */

const formatTime = (ms) =>
  new Date(ms).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

const formatDateTime = (ms) =>
  new Date(ms).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

/* ---------- Fetching rates ---------- */

async function fetchJson(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) {
      const error = new Error(`Request failed with status ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

function buildRates(source, usd, eur, quotedAt) {
  if (![usd, eur, quotedAt].every((n) => Number.isFinite(n) && n > 0)) {
    throw new Error("The service returned invalid rates");
  }
  return {
    source,
    inBrl: { BRL: 1, USD: usd, EUR: eur },
    fetchedAt: Date.now(),
    quotedAt,
  };
}

async function fetchLiveRates() {
  const data = await fetchJson(LIVE_URL);
  // Midpoint between the buying (bid) and selling (ask) prices.
  const midpoint = (quote) => (Number(quote.bid) + Number(quote.ask)) / 2;
  return buildRates(
    "live",
    midpoint(data.USDBRL),
    midpoint(data.EURBRL),
    Math.min(data.USDBRL.timestamp, data.EURBRL.timestamp) * 1000
  );
}

async function fetchDailyRates() {
  const data = await fetchJson(DAILY_URL);
  return buildRates(
    "daily",
    data.rates.BRL,
    data.rates.BRL / data.rates.EUR,
    data.time_last_updated * 1000
  );
}

async function refreshRates() {
  if (isRefreshing) return;
  isRefreshing = true;
  el("retry-button").disabled = true;
  let wait = REFRESH_MS;

  try {
    setRates(await fetchLiveRates());
    lastRefreshFailed = false;
  } catch (error) {
    console.warn("Live rates unavailable:", error.message);
    lastRefreshFailed = true;
    if (error.status === 429) wait = QUOTA_PAUSE_MS;

    // Recent live rates are better than a daily rate, so keep them if we can.
    const isRecent =
      rates && Date.now() - rates.fetchedAt < MAX_SAVED_AGE_MS;
    if (!isRecent) {
      try {
        setRates(await fetchDailyRates());
      } catch (dailyError) {
        console.warn("Daily rates unavailable:", dailyError.message);
      }
    }
  } finally {
    isRefreshing = false;
    el("retry-button").disabled = false;
    scheduleRefresh(wait);
    renderStatus();
  }
}

function setRates(newRates) {
  const previous = rates;
  rates = newRates;
  if (rates.source === "live") saveRates();
  renderRates(previous);
  convert();
}

/* ---------- Saved rates (avoid a new request on every page reload) ---------- */

function saveRates() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rates));
  } catch {
    // Storage can be blocked; the converter works without it.
  }
}

function loadSavedRates() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    const age = Date.now() - saved.fetchedAt;
    const isValid = saved.inBrl.USD > 0 && saved.inBrl.EUR > 0;
    return isValid && age >= 0 && age < MAX_SAVED_AGE_MS ? saved : null;
  } catch {
    return null;
  }
}

/* ---------- Converting ---------- */

function convert() {
  const source = sides[lastEditedSide];
  const target = sides[lastEditedSide === "from" ? "to" : "from"];
  const amount = parseAmount(source.input.value);
  const isInvalid = source.input.value.trim() !== "" && amount === null;

  source.input.setAttribute("aria-invalid", isInvalid);
  target.input.removeAttribute("aria-invalid");
  target.input.value =
    rates && amount !== null
      ? formatAmount(
          amount * getRate(source.select.value, target.select.value)
        )
      : "";

  renderUnitRates(isInvalid);
  fitAmount(sides.from.input);
  fitAmount(sides.to.input);
}

function changeCurrency(changedSide, previousCurrency) {
  const otherSide = changedSide === "from" ? "to" : "from";
  // Picking the currency already used on the other side switches them.
  if (sides[changedSide].select.value === sides[otherSide].select.value) {
    sides[otherSide].select.value = previousCurrency;
  }
  renderCurrencies();
  convert();
}

function switchCurrencies() {
  const { from, to } = sides;
  [from.select.value, to.select.value] = [to.select.value, from.select.value];
  renderCurrencies();
  convert();
}

/* ---------- Rendering ---------- */

function renderCurrencies() {
  for (const side of ["from", "to"]) {
    const currency = sides[side].select.value;
    sides[side].current = currency;
    el(`${side}-side`).dataset.currency = currency;
    el(`${side}-name`).textContent = CURRENCY_NAMES[currency];
    sides[side].input.setAttribute(
      "aria-label",
      `Amount in ${CURRENCY_NAMES[currency]}`
    );
  }
}

function renderUnitRates(isInvalid) {
  for (const [side, other] of [
    ["from", "to"],
    ["to", "from"],
  ]) {
    const a = sides[side].select.value;
    const b = sides[other].select.value;
    let text = rates ? `1 ${a} = ${formatRate(getRate(a, b))} ${b}` : "";
    if (isInvalid && side === lastEditedSide) {
      text = "Use only digits, with a comma or point for decimals.";
    }
    el(`${side}-rate`).textContent = text;
  }
}

function renderRates(previous) {
  for (const [a, b] of PAIRS) {
    const value = getRate(a, b);
    el(`rate-${a}-${b}`).textContent = formatRate(value);

    let change = "";
    if (previous && previous.source === "live" && rates.source === "live") {
      const difference = Number((value - getRate(a, b, previous)).toFixed(4));
      const direction = difference > 0 ? "Up" : "Down";
      change =
        difference === 0
          ? "No change since last update"
          : `${direction} ${formatRate(Math.abs(difference))} since last update`;
    }
    el(`change-${a}-${b}`).textContent = change;
  }

  const link = el("source-link");
  const isLive = rates.source === "live";
  link.textContent = isLive ? "AwesomeAPI" : "ExchangeRate-API";
  link.href = isLive
    ? "https://docs.awesomeapi.com.br/api-de-moedas"
    : "https://www.exchangerate-api.com";
}

function setText(id, text) {
  // Only touch the page on real changes, so screen readers stay quiet.
  if (el(id).textContent !== text) el(id).textContent = text;
}

function renderStatus() {
  const secondsLeft = Math.max(
    0,
    Math.ceil((nextRefreshAt - Date.now()) / 1000)
  );
  const countdown =
    secondsLeft > 90
      ? `${Math.ceil(secondsLeft / 60)} min`
      : `${secondsLeft} s`;
  const nextLabel = lastRefreshFailed ? "Next try" : "Next update";
  const next = isRefreshing ? "Updating…" : `${nextLabel} in ${countdown}`;

  let status = "live";
  let main = "Loading rates…";
  let detail = "";

  if (!rates) {
    if (lastRefreshFailed) {
      status = "error";
      main = "Rates couldn’t be loaded. Check your connection.";
      detail = next;
    }
  } else if (rates.source === "daily") {
    status = "daily";
    main = `Live rates unavailable. Using daily rate from ${formatDateTime(rates.quotedAt)}`;
    detail = next;
  } else if (lastRefreshFailed) {
    status = "stale";
    main = `Update failed. Using rates from ${formatDateTime(rates.fetchedAt)}`;
    detail = next;
  } else {
    main = `Last updated ${formatTime(rates.fetchedAt)}`;
    const isOldQuote = rates.fetchedAt - rates.quotedAt > OLD_QUOTE_MS;
    detail = isOldQuote
      ? `${next}. Latest market quote: ${formatDateTime(rates.quotedAt)}`
      : next;
  }

  document.body.dataset.status = status;
  // Announce problems to screen readers, but not every routine update.
  el("status-main").setAttribute(
    "aria-live",
    status === "live" ? "off" : "polite"
  );
  setText("status-main", main);
  setText("status-detail", detail);
  el("retry-button").hidden = !lastRefreshFailed;

  const elapsed =
    (Date.now() - waitStartedAt) / (nextRefreshAt - waitStartedAt || 1);
  el("refresh-progress").style.transform = `scaleX(${Math.min(1, elapsed)})`;
}

// Long numbers get narrower letterforms first, then a smaller size.
function fitAmount(input) {
  input.style.removeProperty("--amount-size");
  for (const width of [100, 85, 72, 62]) {
    input.style.setProperty("--amount-width", `${width}%`);
    if (input.scrollWidth <= input.clientWidth) return;
  }
  const size = parseFloat(getComputedStyle(input).fontSize);
  const ratio = input.clientWidth / input.scrollWidth;
  input.style.setProperty(
    "--amount-size",
    `${Math.max(20, Math.floor(size * ratio * 0.97))}px`
  );
}

/* ---------- Timer ---------- */

function scheduleRefresh(wait, startedAt = Date.now()) {
  waitStartedAt = startedAt;
  nextRefreshAt = startedAt + wait;
}

function tick() {
  // No requests while the tab is in the background, to save API quota.
  if (document.hidden) return;
  if (Date.now() >= nextRefreshAt) refreshRates();
  renderStatus();
}

/* ---------- Start ---------- */

for (const side of ["from", "to"]) {
  const { input, select } = sides[side];
  input.addEventListener("input", () => {
    lastEditedSide = side;
    convert();
  });
  input.addEventListener("focus", () => input.select());
  select.addEventListener("change", () =>
    changeCurrency(side, sides[side].current)
  );
}
el("switch-button").addEventListener("click", switchCurrencies);
el("retry-button").addEventListener("click", refreshRates);
document.addEventListener("visibilitychange", tick);
window.addEventListener("resize", () => {
  fitAmount(sides.from.input);
  fitAmount(sides.to.input);
});

renderCurrencies();
const savedRates = loadSavedRates();
if (savedRates) {
  setRates(savedRates);
  scheduleRefresh(REFRESH_MS, savedRates.fetchedAt);
} else {
  convert();
}
document.fonts?.ready.then(convert);
tick();
setInterval(tick, 1000);
