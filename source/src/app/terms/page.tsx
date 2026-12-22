import { T } from "@/lib/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { ADDRESS, EFFECTIVE, EMAIL, LegalPage, OPERATOR } from "@/components/music/legal-page";

export const metadata: Metadata = { title: "Terms of Service · Kinsmusic" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      effective={EFFECTIVE}
      summary={[
        "Requesting a song is free. A request is not a promise that it plays at a set time.",
        "Be respectful. We may remove requests or messages that break the rules.",
        "Paid extras are optional, and you see the price before paying.",
        "YouTube's own Terms of Service also apply to the music.",
        "Ontario law applies. Your consumer rights stay in place.",
      ]}
      intro={[
        <>These terms govern use of Kinsmusic, a service of {OPERATOR} By accepting these terms and using the service, you agree to these terms and to be bound by the <a className="text-accent underline underline-offset-2" href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer"><T k="consent.youtube" /></a>.</>,
        <>Our <Link className="text-accent underline underline-offset-2" href="/privacy"><T k="consent.privacy" /></Link> explains how we handle information and your choices.</>,
      ]}
      sections={[
        { heading: "1. Service and eligibility", body: ["Kinsmusic provides music discovery, song requests and related community experience tools. The proposed public street music network, host onboarding and host payments are not offered until enabled and applicable permissions are obtained. You must have legal capacity to agree to these terms or appropriate guardian consent. Host eligibility is governed separately by applicable law, permit conditions and the host agreement."] },
        { heading: "2. YouTube content and restrictions", body: ["YouTube content remains subject to YouTube terms, availability, geographic restrictions, rights-holder permissions and applicable law. Kinsmusic does not transfer ownership or grant additional rights in that content. Do not download, extract audio, bypass advertising, hide required player elements, manipulate engagement metrics or access content in a manner not authorized by YouTube. Do not use shared credentials or attempt to circumvent account restrictions. Public or commercial playback is permitted only when the necessary platform authorization and music rights have been obtained. A consumer YouTube subscription alone does not establish those permissions."] },
        { heading: "3. Song requests and conduct", body: ["Requests are subject to availability, queue management, safety and content restrictions. A request does not guarantee playback at any particular time or location. Do not submit unlawful, harassing, discriminatory, fraudulent or infringing content, interfere with the service or other users, or attempt unauthorized access. We may moderate requests and restrict misuse proportionately."] },
        { heading: "4. Contributions and optional paid features", body: ["Contributions are voluntary support and are not charitable donations or tax-deductible. No payment is required to access YouTube content. Before payment, we disclose the price, currency and what you receive. Optional paid features are offered only where permitted by law and YouTube policies. We will not charge for access to YouTube content or compensate users for generating YouTube views or other engagement metrics. Any proposed host and platform revenue split is not binding until finalized in the host agreement and payment disclosures."] },
        { heading: "5. Payment issues", body: ["Transactions are processed by Stripe. Contact support promptly about unauthorized, duplicate or mistaken transactions. Refunds and chargebacks are handled under the disclosed transaction terms and applicable consumer law. Nothing in these terms limits mandatory refund or cancellation rights."] },
        { heading: "6. Independent hosts and public locations", body: ["Host participation requires a separate agreement, applicable permits, eligibility verification and lawful music use. Hosts must observe municipal location, equipment, noise, hours and safety requirements. Maps and educational materials are guidance, not permits or guarantees that a location is lawful. No public playback may begin through the proposed network until the applicable authorizations are secured. These terms do not waive employment rights."] },
        { heading: "7. Intellectual property", body: ["Kinsmusic branding, software and original materials are protected by applicable intellectual property laws. You keep the rights in your own submissions and give us limited permission to process and display them as needed to run the service you asked for. You must have permission to submit material belonging to others. Rights in YouTube content remain with the relevant rights holders."] },
        { heading: "8. Availability, changes and termination", body: ["Service and third-party content availability may vary. We may change or discontinue features for operational, legal or safety reasons, with notice where required. We may suspend access for material violations, fraud, safety risks or legal requirements, and provide a review channel. You may stop using the service at any time. Accrued payment obligations and statutory rights survive termination."] },
        { heading: "9. Liability and consumer rights", body: ["To the extent permitted by law, the service is provided as available, without a guarantee of uninterrupted operation, particular earnings or availability of specific songs. Nothing excludes liability or remedies that cannot lawfully be excluded, including consumer protection, privacy or employment rights."] },
        { heading: "10. Governing law and contact", body: [<>These terms are governed by the laws of Ontario and applicable federal laws of Canada, without limiting mandatory protections or forums available to you. Questions, disputes and notices: <a href={`mailto:${EMAIL}`}>{EMAIL}</a>, {ADDRESS}. Material changes will be communicated and renewed acceptance requested where required.</>] },
      ]}
    />
  );
}
