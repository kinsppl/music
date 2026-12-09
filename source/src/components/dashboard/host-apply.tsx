"use client";

import { Phone, ShieldCheck } from "lucide-react";
import { Info } from "@/components/icons";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { HOST_AGREEMENT } from "@/lib/agreements";
import { checkHostPhone } from "@/lib/host-phone";
import { becomeHost, useDemo } from "@/lib/demo-store";
import { cn } from "@/lib/format";
import { AgreementRules } from "./agreement-rules";
import { Steps } from "./booking-parts";
import { BackLink, Button, ButtonLink, Card, Help, Note, PageTitle, SectionLabel, Skeleton } from "./ui";

/*
 * Become a host (docs/host-onboarding.md): verify a GTA mobile number, say a
 * little about yourself, accept the host agreement. No ID or selfie check.
 */

const STEPS = ["Phone", "About you", "Agreement"] as const;
const LANGUAGES = ["English", "French", "Mandarin", "Cantonese", "Korean", "Punjabi", "Hindi", "Tagalog", "Spanish", "Portuguese", "Arabic", "Tamil", "Urdu", "Farsi", "Italian"];
/** Preview only: the SMS code. */
const DEMO_CODE = "123456";

const input = "h-12 w-full rounded-[16px] border border-line bg-white px-4 text-[16px] outline-none focus:border-accent/50 md:text-[15px]";

export function HostApply() {
  const demo = useDemo();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [verified, setVerified] = useState<{ e164: string; display: string } | null>(null);
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState(false);
  const [headline, setHeadline] = useState("");
  const [languages, setLanguages] = useState<string[]>(["English"]);
  const [agreed, setAgreed] = useState(false);

  if (!demo) return <Skeleton className="h-[520px]" />;

  if (demo.host) {
    return (
      <Card className="flex flex-col items-start gap-3">
        <PageTitle>You&apos;re already a host</PageTitle>
        <ButtonLink href="/dashboard/host" variant="filled">
          Go to hosting
        </ButtonLink>
      </Card>
    );
  }

  function sendCode() {
    const result = checkHostPhone(phone);
    if (!result.ok) {
      setPhoneError(result.message);
      return;
    }
    setPhoneError(null);
    setVerified({ e164: result.e164, display: result.display });
    setCodeSent(true);
  }

  function checkCode() {
    if (code.replace(/\D/g, "") !== DEMO_CODE) {
      setCodeError(true);
      return;
    }
    setStep(2);
  }

  function finish() {
    if (!verified || !agreed) return;
    becomeHost({ phone: verified.e164, headline: headline.trim(), languages });
    router.push("/dashboard/host");
  }

  return (
    <>
      <BackLink href="/dashboard/host">Back to hosting</BackLink>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle>Become a host</PageTitle>
        <Steps current={step} labels={STEPS} label="Host sign-up steps" />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-7">
        <Card className="flex flex-col gap-5">
          {step === 1 ? (
            <>
              <div className="flex flex-col gap-1">
                <h2 className="text-[18px] font-semibold">Verify your mobile number</h2>
                <Help>We text you a code. Hosts need a Toronto or GTA mobile number, not a virtual number.</Help>
              </div>
              <div>
                <SectionLabel htmlFor="phone">Mobile number</SectionLabel>
                <div className="flex flex-wrap gap-2.5">
                  <input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    placeholder="416 555 0123"
                    value={phone}
                    disabled={codeSent}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setPhoneError(null);
                    }}
                    onKeyDown={(e) => e.key === "Enter" && sendCode()}
                    aria-invalid={Boolean(phoneError)}
                    aria-describedby="phone-help"
                    className={cn(input, "max-w-[280px] flex-1", phoneError && "border-bad")}
                  />
                  {codeSent ? (
                    <Button
                      variant="plain"
                      onClick={() => {
                        setCodeSent(false);
                        setCode("");
                        setCodeError(false);
                      }}
                    >
                      Change number
                    </Button>
                  ) : (
                    <Button variant="filled" onClick={sendCode} disabled={!phone.trim()}>
                      Send code
                    </Button>
                  )}
                </div>
                {phoneError ? (
                  <p id="phone-help" role="alert" className="mt-2 text-[13px] font-medium text-bad">
                    {phoneError}
                  </p>
                ) : (
                  <Help className="mt-2">
                    <span id="phone-help">Accepted area codes: 416, 647, 437, 942, 905, 289, 365, 742.</span>
                  </Help>
                )}
              </div>

              {codeSent && verified ? (
                <div>
                  <SectionLabel htmlFor="code">Code sent to {verified.display}</SectionLabel>
                  <div className="flex flex-wrap gap-2.5">
                    <input
                      id="code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      placeholder="6-digit code"
                      value={code}
                      onChange={(e) => {
                        setCode(e.target.value);
                        setCodeError(false);
                      }}
                      onKeyDown={(e) => e.key === "Enter" && checkCode()}
                      aria-invalid={codeError}
                      className={cn(input, "max-w-[200px] tracking-[0.2em]", codeError && "border-bad")}
                    />
                    <Button variant="filled" onClick={checkCode} disabled={code.replace(/\D/g, "").length !== 6}>
                      Verify
                    </Button>
                  </div>
                  {codeError ? (
                    <p role="alert" className="mt-2 text-[13px] font-medium text-bad">
                      That code doesn&apos;t match. Check the text and try again.
                    </p>
                  ) : null}
                </div>
              ) : null}

              <Note icon={<Info />}>
                Preview: no text is sent. The code is <strong>{DEMO_CODE}</strong>. Numbers ending in 0000 act as a
                virtual number and 1111 as a landline, so you can see those rejections.
              </Note>
            </>
          ) : step === 2 ? (
            <>
              <div className="flex flex-col gap-1">
                <h2 className="text-[18px] font-semibold">About you</h2>
                <Help>Shown on your profile. You&apos;ll add activities next.</Help>
              </div>
              <div>
                <SectionLabel htmlFor="headline">Headline</SectionLabel>
                <input
                  id="headline"
                  maxLength={80}
                  placeholder="Teacher who loves long walks and good coffee"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className={input}
                />
              </div>
              <div>
                <SectionLabel>Languages you can host in</SectionLabel>
                <div className="flex flex-wrap gap-2">
                  {LANGUAGES.map((l) => {
                    const on = languages.includes(l);
                    return (
                      <button
                        key={l}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setLanguages(on ? languages.filter((x) => x !== l) : [...languages, l])}
                        className="ios-chip h-9 px-3.5 text-[14px]"
                      >
                        {l}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex gap-2.5">
                <Button onClick={() => setStep(1)}>Back</Button>
                <Button variant="filled" onClick={() => setStep(3)} disabled={!headline.trim() || !languages.length}>
                  Continue
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-1">
                <h2 className="text-[18px] font-semibold">{HOST_AGREEMENT.title}</h2>
                <Help>Guests accept their own agreement with every request, so both sides agree to the same rules.</Help>
              </div>
              <AgreementRules rules={HOST_AGREEMENT.rules} />
              <label className="flex items-start gap-3 rounded-2xl bg-accent-tint px-4 py-3 text-[14px] leading-5">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 size-5 shrink-0 accent-[#5b4ba6]"
                />
                I agree to the host agreement. Breaking it can get my activities removed and my account closed.
              </label>
              <div className="flex gap-2.5">
                <Button onClick={() => setStep(2)}>Back</Button>
                <Button variant="filled" onClick={finish} disabled={!agreed}>
                  Start hosting
                </Button>
              </div>
            </>
          )}
        </Card>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
          <Card className="flex flex-col gap-3">
            <h2 className="flex items-center gap-2 text-[16px] font-semibold">
              <ShieldCheck className="size-[18px] text-accent" strokeWidth={2} aria-hidden />
              How hosting works
            </h2>
            <ol className="flex list-decimal flex-col gap-2 pl-5 text-[14px] leading-5 text-body">
              <li>Verify your GTA mobile number.</li>
              <li>Add an activity with a Google Maps link to the public place where it happens.</li>
              <li>An automatic check approves clear public places. Anything else goes to a person on our team.</li>
              <li>Guests book the activity. You both agree to the same rules every time.</li>
            </ol>
          </Card>
          {verified && step > 1 ? (
            <Card className="flex items-center gap-3">
              <Phone className="size-5 text-ok" strokeWidth={2} aria-hidden />
              <div>
                <p className="text-[14px] font-semibold">{verified.display}</p>
                <Help>Phone verified</Help>
              </div>
            </Card>
          ) : null}
        </aside>
      </div>
    </>
  );
}
