import type { Metadata } from "next";
import { PrivacyChoices } from "@/components/music/consent";
import { ADDRESS, EMAIL, LegalPage, OPERATOR } from "@/components/music/legal-page";

export const metadata: Metadata = { title: "Privacy Policy · Kinsmusic" };

const a = (href: string) => <a href={href} target="_blank" rel="noopener noreferrer">{href.replace(/^https?:\/\//, "")}</a>;
const mail = <a href={`mailto:${EMAIL}`}>{EMAIL}</a>;

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      effective="December 29, 2026"
      summary={[
        "We use YouTube to find and play songs, so YouTube and Google get some information when music plays.",
        "We keep your song requests and messages only to run the queue and stop abuse.",
        "After you agree, we count visits and what people use, to see how Kinsmusic is doing. You can turn this off.",
        "We never sell your information.",
        "Payments go through Stripe. We never see your card number.",
        "You can withdraw your agreement or ask us to delete your information at any time.",
      ]}
      intro={[
        `Kinsmusic is a service of ${OPERATOR} This policy explains how we handle personal information when you use our music discovery, song request and related community experience services. Features described as planned apply only when introduced and disclosed at the point of collection.`,
      ]}
      sections={[
        {
          heading: "1. Information we collect",
          body: [
            "Depending on the features you use, we may process information you provide, such as song requests, messages, contact details and account details; and technical information such as IP address, browser, device, timestamps, browser storage and security logs. We collect only information reasonably needed for the stated purposes.",
            "If you sign in with Google, we receive your name, email address and profile picture from Google to create your account. When you pay for an optional feature, our payment provider, Stripe, sends us the transaction identifier, amount, status and refunds. Payment card and bank details are entered directly with Stripe; we never ask for them in song requests or messages.",
            "Your browser keeps a few small records on this site only: a random guest number, which requests are yours, whether you agreed to this policy, and a random visit number. They are not used to track you on other sites.",
            "Counting visits: after you agree to this policy, we count your visit to see how many people come, where they found us and which features they use. For each visit we keep the time, your city, province or state, and country, the website you came from, the random visit number, and whether you pressed Play, searched, requested a song, added a voice message or opened the payment page. We also see your type of device. These records do not contain your name, your IP address, your songs or your messages, and we do not use them for ads. We do not count visits that appear to come from Quebec, the European Union, the European Economic Area, the United Kingdom or Switzerland.",
            "If host registration is introduced, we may collect identity and contact details, municipal permit information, agreement acceptance, operating session details and location information.",
          ],
        },
        {
          heading: "2. YouTube and Google",
          body: [
            "Kinsmusic uses YouTube API Services to support music discovery and playback. YouTube may supply public video identifiers, titles, channel information, thumbnails and other public metadata. When the embedded player is loaded, Google and YouTube may receive device and network information, playback interactions and cookies in accordance with their own policies. Third parties, including YouTube, may serve content and advertisements and may access or store information on your device through cookies or similar technologies.",
            <>Google Privacy Policy: {a("https://www.google.com/policies/privacy")}</>,
            "When you tap the place name to see where the music is playing, a Google map opens inside the page. The map is loaded from Google Maps only when you open it, and Google may then receive device and network information and set cookies under its own policies.",
            <>YouTube Terms of Service: {a("https://www.youtube.com/t/terms")}</>,
            <>We never ask for your YouTube password. You may revoke Google access at {a("https://security.google.com/settings/security/permissions")} and ask us separately to delete your information.</>,
          ],
        },
        {
          heading: "3. How information is used",
          body: [
            "We use information to provide requested functionality, operate song queues, read approved messages aloud, maintain accounts, prevent abuse, troubleshoot problems, respond to inquiries and comply with legal obligations. When host features are introduced, information may also be used to assess eligibility, verify permits, attribute contributions, calculate platform fees, reconcile payments and administer disputes. We will seek additional consent where required for new purposes.",
          ],
        },
        {
          heading: "4. Sharing and service providers",
          body: [
            "Access is limited to authorized personnel and service providers who need information for their assigned functions: GitHub Pages (website hosting), Cloudflare (server, spam checks, visit records and the voice that reads messages aloud), Supabase (database and sign-in), Stripe (payments), Google and YouTube (sign-in, music search and playback), and Telegram, a messaging app used to review requests and to receive visit counts. We may disclose information where required by law or to address fraud, safety or legal claims.",
            "We do not sell personal information. Third-party services operate under their own privacy terms. Information may be processed outside Canada and subject to local laws.",
          ],
        },
        {
          heading: "5. Consent, cookies and location",
          body: [
            "We ask you to agree to this policy before you use Kinsmusic features, such as requesting a song or starting playback. Optional data collection, including precise location and nonessential tracking, requires separate notice and consent. Counting visits, described in section 1, starts only after you agree to this policy. You can stop it at any time under Your privacy choices below and keep using every feature. You may decline optional permissions or withdraw consent, subject to legal and contractual limits; some features may then be unavailable. Browser settings may limit cookies, but embedded playback may be affected.",
          ],
        },
        {
          heading: "6. Retention and deletion",
          body: [
            "We retain personal information only as needed for the purposes described, legal obligations and dispute resolution. YouTube API data is refreshed or deleted as YouTube's policies require. If authorized access is revoked or deletion is requested, applicable data is deleted within the required period. Requests to delete other personal information are handled subject to lawful retention requirements. Visit records are deleted after 90 days, and the random visit number one year after your last visit. Visit messages in our Telegram chat stay until we delete them. Backup copies are restricted and removed through the backup lifecycle.",
          ],
        },
        {
          heading: "7. Security and incidents",
          body: [
            "We use safeguards appropriate to the sensitivity of information, including restricted access and secure transmission. No system is completely secure. We investigate suspected breaches and notify affected individuals and regulators when required by law.",
          ],
        },
        {
          heading: "8. Your rights and choices",
          body: [
            "You may request access to your personal information, correction of inaccuracies, withdrawal of consent or deletion, subject to applicable law. We may verify your identity before fulfilling requests and aim to respond within statutory deadlines.",
            <>You may raise a privacy complaint with our privacy contact or the Office of the Privacy Commissioner of Canada: {a("https://www.priv.gc.ca/")}</>,
          ],
        },
        {
          heading: "9. Children",
          body: ["Kinsmusic is not directed at children under 13. We do not knowingly collect their personal information without legally appropriate consent."],
        },
        {
          heading: "10. Changes and contact",
          body: [
            "We will post updated policies with the effective date and ask you to agree again when a change requires it.",
            <>Privacy officer: Jaywhy Kim, {OPERATOR}, {mail}, {ADDRESS}.</>,
          ],
        },
      ]}
      extra={
        <section id="choices" className="flex scroll-mt-6 flex-col gap-3">
          <h2 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] md:text-[26px] md:leading-8">Your privacy choices</h2>
          <div className="card p-[22px]">
            <PrivacyChoices />
          </div>
        </section>
      }
    />
  );
}
