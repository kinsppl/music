"use server";

/*
 * Contact form messages (/contact).
 *
 * Each message is POSTed as JSON to CONTACT_WEBHOOK_URL, the same way
 * early-access sign-ups go to WAITLIST_WEBHOOK_URL (a Google Apps Script web
 * app, a Zapier/Make hook, a Slack incoming webhook…). Without it, messages
 * are only written to the server log, so set it before launch.
 *
 * Payload: { name, email, topic, message, createdAt }
 */

import { CONTACT_TOPICS } from "./contact-topics";

export interface ContactState {
  status: "idle" | "success" | "error";
  message?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function field(formData: FormData, name: string, max = 200): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function sendContactMessage(_prev: ContactState, formData: FormData): Promise<ContactState> {
  // Honeypot: real visitors never see or fill this field.
  if (field(formData, "company")) return { status: "success" };

  const email = field(formData, "email", 254).toLowerCase();
  if (!EMAIL.test(email)) return { status: "error", message: "Please enter a valid email address so we can reply." };

  const message = field(formData, "message", 4000);
  if (message.length < 10) return { status: "error", message: "Please tell us a little more in your message." };

  const topic = field(formData, "topic", 40);
  const entry = {
    name: field(formData, "name", 120),
    email,
    topic: (CONTACT_TOPICS as readonly string[]).includes(topic) ? topic : "General question",
    message,
    createdAt: new Date().toISOString(),
  };

  const webhook = process.env.CONTACT_WEBHOOK_URL;
  if (!webhook) {
    console.info("[contact] CONTACT_WEBHOOK_URL is not set, message only logged:", entry);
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
    console.error("[contact] Failed to send message", entry, error);
    return { status: "error", message: "Something went wrong on our side. Please try again in a moment." };
  }

  return { status: "success" };
}
