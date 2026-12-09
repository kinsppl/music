/*
 * Both sides agree, every time (docs/host-onboarding.md):
 *   - Hosts accept the host agreement when they switch on hosting, and
 *     confirm each activity is platonic and at its public place.
 *   - Guests accept the guest agreement with every request they send.
 * We store the version and time of each acceptance; bump the version when the
 * wording changes so people accept the new one.
 *
 * Draft wording for the preview — have a Canadian lawyer review before launch.
 */

export const AGREEMENT_VERSION = "2026-11-06";

/** Rules both sides share. */
const SHARED = [
  "Kinspeople is platonic companionship only. No romantic or sexual services, requests or contact.",
  "Meet only at the public place in the booking. Never at a home, hotel room or private space, and don't move somewhere else.",
  "Keep every message and payment in the app. Don't share phone numbers, emails, social handles or links.",
  "Treat each other with respect. Either person can end the kinship at any time and leave.",
  "Report anything that feels wrong. In an emergency, call 911 first.",
];

export const HOST_AGREEMENT = {
  title: "Host agreement",
  rules: [
    ...SHARED,
    "Your activities are things you actually host, described honestly, at a real public place.",
    "Your photos and name are really you. Your phone number is your own mobile number.",
    "You're 18 or older, and you're responsible for your own taxes on what you earn.",
  ],
} as const;

export const GUEST_AGREEMENT = {
  title: "Guest agreement",
  rules: [
    ...SHARED,
    "The host can decline or end the activity if these rules aren't followed.",
    "You're 18 or older and the account is yours.",
  ],
} as const;
