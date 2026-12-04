const namespace = "http://ws.baroservice.com/";
const xmlEntities = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };

function element(xml, name) {
  return xml.match(new RegExp(`<(?:[\\w.-]+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?${name}>`))?.[1].trim();
}

export function barobillSettings(env) {
  const mode = env.BAROBILL_MODE;
  const key = env.BAROBILL_CERT_KEY?.trim();
  const business = (env.BAROBILL_CORP_NUMBER || env.KB_BUSINESS_NUMBER || "").replace(/-/g, "").trim();
  const member = env.BAROBILL_MEMBER_ID?.trim();
  if (!["test", "production"].includes(mode) || !key || !/^\d{10}$/.test(business) || !member) return null;
  return {
    mode,
    origin: mode === "test" ? "https://testws.baroservice.com" : "https://ws.baroservice.com",
    credentials: { CERTKEY: key, CorpNum: business },
    member,
    account: (env.KB_ACCOUNT_NUMBER || "").replace(/-/g, "").trim(),
    sender: (env.BAROBILL_SMS_FROM || "").replace(/-/g, "").trim(),
  };
}

async function request(settings, service, operation, parameters) {
  const fields = Object.entries({ ...settings.credentials, ...parameters })
    .map(([name, value]) => `<${name}>${String(value).replace(/[&<>]/g, c => xmlEntities[c])}</${name}>`)
    .join("");
  const response = await fetch(`${settings.origin}/${service}.asmx`, {
    method: "POST",
    redirect: "manual",
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
    headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: `"${namespace}${operation}"` },
    body: `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><${operation} xmlns="${namespace}">${fields}</${operation}></soap:Body></soap:Envelope>`,
  });
  if (!response.ok) throw new Error("Barobill HTTP error");
  const result = element(await response.text(), operation + "Result");
  if (result === undefined) throw new Error("Barobill response is missing the SOAP result");
  return result;
}

export async function checkBarobillBank(settings, now = new Date()) {
  if (!settings || !/^\d{8,20}$/.test(settings.account)) return { status: "setup" };
  const date = bankDay(now);
  const result = await bankPage(settings, date, 1, 1);
  const page = Number(element(result, "CurrentPage"));
  if (Number.isInteger(page) && page < 0) return { status: "rejected", code: page, date };
  const count = Number(element(result, "MaxIndex"));
  if (page !== 1 || !Number.isSafeInteger(count) || count < 0) throw new Error("Invalid Barobill bank result");
  return { status: "ok", count, date };
}

export function bankDay(now) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function bankPage(settings, date, size, page) {
  return request(settings, "BANKACCOUNT", "GetDailyBankAccountTransLog", {
    ID: settings.member, BankAccountNum: settings.account, BaseDate: date.replaceAll("-", ""),
    TransDirection: 1, CountPerPage: size, CurrentPage: page, OrderDirection: 1,
  });
}

function bankText(xml, field) {
  const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
  return (element(xml, field) ?? "").replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi, (match) => {
    const key = match.slice(1, -1);
    if (key[0] !== "#") return entities[key] ?? match;
    const code = key[1] === "x" ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });
}

function transaction(row, date) {
  const ref = bankText(row, "TransRefKey");
  // For KB, Barobill documents TransRemark2 as the text on the receiving account.
  const accountLabel = bankText(row, "TransRemark2");
  const remark = (accountLabel || bankText(row, "TransRemark1")).slice(0, 120);
  const amounts = ["Deposit", "Withdraw"].map(field => bankText(row, field).replaceAll(",", ""));
  if (amounts.some(value => value && !/^\d+$/.test(value))) throw new Error("Invalid Barobill amount");
  const [deposit, withdraw] = amounts.map(Number);
  const rawTime = bankText(row, "TransDT").replace(/[- :T]/g, "");
  if (!ref || ![deposit, withdraw].every(Number.isSafeInteger) || !/^\d{8}(?:\d{4}(?:\d{2})?)?$/.test(rawTime)) {
    throw new Error("Invalid Barobill transaction");
  }
  const day = `${rawTime.slice(0,4)}-${rawTime.slice(4,6)}-${rawTime.slice(6,8)}`;
  const time = rawTime.slice(8).padEnd(6, "0");
  const recorded = new Date(`${day}T${time.slice(0,2)}:${time.slice(2,4)}:${time.slice(4)}+09:00`);
  if (day !== date || !Number.isFinite(recorded.getTime())) throw new Error("Invalid Barobill transaction date");
  const label = accountLabel.replace(/\s/g, "");
  const dues = label.endsWith("연회비"), conference = label.endsWith("학술대회");
  return { ref, remark, deposit, withdraw, occurred: recorded.toISOString(), year: Number(day.slice(0,4)),
    name: dues ? label.slice(0, -3) : conference ? label.slice(0, -4) : label,
    purpose: dues ? "dues" : conference ? "conference-explicit" : "conference", hasTime: rawTime.length >= 12 };
}

export async function* bankTransactions(settings, date) {
  let pages = 1;
  for (let page = 1; page <= pages; page++) {
    const result = await bankPage(settings, date, 100, page);
    const current = Number(element(result, "CurrentPage"));
    const count = Number(element(result, "MaxIndex"));
    if (page === 1 && (current === -50252 || (current === 0 && count === 0))) return;
    pages = Number(element(result, "MaxPageNum"));
    if (current !== page || !Number.isSafeInteger(pages) || pages < 0) {
      throw new Error(current < 0 ? `Barobill rejected bank sync (${current})` : "Invalid Barobill pagination");
    }
    const rows = Array.from(result.matchAll(/<BankAccountTransLog(?:\s[^>]*)?>([\s\S]*?)<\/BankAccountTransLog>/g), match => transaction(match[1], date));
    if (!rows.length && count > 0) throw new Error("Barobill transaction list is missing");
    yield rows;
  }
}

export async function checkBarobillSms(settings) {
  if (!settings || !/^\d{8,12}$/.test(settings.sender)) return { status: "setup" };
  const [authorization, sender] = await Promise.all([
    request(settings, "SMS", "GetSMSAuthState", { ID: settings.member }),
    request(settings, "SMS", "CheckSMSFromNumber", { FromNumber: settings.sender }),
  ]);
  if (![authorization, sender].every(value => /^-?\d+$/.test(value))) throw new Error("Invalid Barobill SMS result");
  return { status: "checked", authorization: Number(authorization), sender: Number(sender) };
}

export async function sendBarobillSms(settings, to, contents) {
  const result = await request(settings, "SMS", "SendMessage", {
    SenderID: settings.member, FromNumber: settings.sender, ToName: "", ToNumber: to, Contents: contents,
    SendDT: "", RefKey: "",
  });
  if (/^-\d+$/.test(result)) return "failed";
  return /^[\w-]+$/.test(result) && /\D/.test(result) ? "sent" : "unknown";
}
