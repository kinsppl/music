/** Topics on the /contact form. Kept out of src/lib/contact.ts because a "use server" file can only export async functions. */
export const CONTACT_TOPICS = ["General question", "Safety concern", "Hosting", "Privacy request", "Press"] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];
