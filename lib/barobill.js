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
  const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const result = await request(settings, "BANKACCOUNT", "GetDailyBankAccountTransLog", {
    ID: settings.member, BankAccountNum: settings.account, BaseDate: date.replaceAll("-", ""),
    TransDirection: 1, CountPerPage: 1, CurrentPage: 1, OrderDirection: 2,
  });
  const page = Number(element(result, "CurrentPage"));
  if (Number.isInteger(page) && page < 0) return { status: "rejected", code: page, date };
  const count = Number(element(result, "MaxIndex"));
  if (page !== 1 || !Number.isSafeInteger(count) || count < 0) throw new Error("Invalid Barobill bank result");
  return { status: "ok", count, date };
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
