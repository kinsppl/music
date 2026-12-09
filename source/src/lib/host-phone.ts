/*
 * Host phone rule (docs/host-onboarding.md): hosts verify a GTA mobile number.
 * No ID or selfie check. The number must:
 *   1. be a valid North American number,
 *   2. use a GTA area code (Toronto 416/647/437/942, the 905 region 905/289/365/742),
 *   3. be a real mobile line, not a virtual (VoIP) number or a landline.
 *
 * Production: step 3 is a carrier lookup on the server (e.g. Twilio Lookup v2
 * with the `line_type_intelligence` field; accept only `mobile`), then a
 * 6-digit SMS code (e.g. Twilio Verify). The preview fakes both; see
 * `demoLineType` below.
 */

export const GTA_AREA_CODES = {
  "416": "Toronto",
  "647": "Toronto",
  "437": "Toronto",
  "942": "Toronto",
  "905": "GTA",
  "289": "GTA",
  "365": "GTA",
  "742": "GTA",
} as const;

export type LineType = "mobile" | "voip" | "landline";

export type PhoneCheck =
  | { ok: true; e164: string; display: string }
  | { ok: false; reason: "format" | "area" | "voip" | "landline"; message: string };

/** 10 digits (NANP) from whatever the person typed, or null. */
export function phoneDigits(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);
  // Area code and exchange can't start with 0 or 1.
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(digits) ? digits : null;
}

export function formatPhone(digits: string) {
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

/**
 * Preview stand-in for the carrier lookup. Numbers ending in 0000 act as a
 * virtual (VoIP) number and 1111 as a landline, so the rejections can be seen.
 */
export function demoLineType(digits: string): LineType {
  if (digits.endsWith("0000")) return "voip";
  if (digits.endsWith("1111")) return "landline";
  return "mobile";
}

export function checkHostPhone(input: string, lineType: (digits: string) => LineType = demoLineType): PhoneCheck {
  const digits = phoneDigits(input);
  if (!digits) return { ok: false, reason: "format", message: "Enter a 10-digit mobile number, like 416 555 0123." };
  if (!(digits.slice(0, 3) in GTA_AREA_CODES)) {
    return {
      ok: false,
      reason: "area",
      message: "Hosts need a Toronto or GTA mobile number for now (416, 647, 437, 942, 905, 289, 365 or 742).",
    };
  }
  const type = lineType(digits);
  if (type === "voip") {
    return { ok: false, reason: "voip", message: "That looks like a virtual number. Use the mobile number from your phone carrier." };
  }
  if (type === "landline") {
    return { ok: false, reason: "landline", message: "That looks like a landline. Use a mobile number that can receive texts." };
  }
  return { ok: true, e164: `+1${digits}`, display: formatPhone(digits) };
}
