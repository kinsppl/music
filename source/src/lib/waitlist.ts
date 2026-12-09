"use server";

import { AREAS } from "@/lib/areas";

/*
 * Early-access sign-ups.
 *
 * Each sign-up is POSTed as JSON to WAITLIST_WEBHOOK_URL — a Google Apps
 * Script web app that appends to a Sheet, a Zapier/Make hook, a Slack
 * incoming webhook, etc. (see README → "Early-access sign-ups"). Without it,
 * sign-ups are only written to the server log, so set it before launch.
 *
 * Payload: { email, area, role, source, page, createdAt, userAgent? }
 */

export type WaitlistRole = "member" | "kinsperson";

export interface WaitlistState {
  status: "idle" | "success" | "error";
  message?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AREA_SLUGS = new Set([...AREAS.map((a) => a.slug), "elsewhere"]);

function field(formData: FormData, name: string, max = 200): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function joinWaitlist(_prev: WaitlistState, formData: FormData): Promise<WaitlistState> {
  // Honeypot: real visitors never see or fill this field.
  if (field(formData, "company")) return { status: "success" };

  const email = field(formData, "email", 254).toLowerCase();
  if (!EMAIL.test(email)) {
    return { status: "error", message: "Please enter a valid email address." };
  }

  const area = field(formData, "area", 40);
  const role: WaitlistRole = field(formData, "role", 20) === "kinsperson" ? "kinsperson" : "member";

  const entry = {
    email,
    area: AREA_SLUGS.has(area) ? area : "",
    role,
    source: field(formData, "source", 120),
    page: field(formData, "page", 300),
    createdAt: new Date().toISOString(),
  };

  const webhook = process.env.WAITLIST_WEBHOOK_URL;
  if (!webhook) {
    console.info("[waitlist] WAITLIST_WEBHOOK_URL is not set — sign-up only logged:", entry);
    return { status: "success" };
  }

  try {
    const response = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`Webhook responded ${response.status}`);
  } catch (error) {
    console.error("[waitlist] Failed to store sign-up", entry, error);
    return { status: "error", message: "Something went wrong on our side. Please try again in a moment." };
  }

  return { status: "success" };
}
