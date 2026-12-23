import React, { useEffect, useRef, useState } from 'react';
import emailjs from '@emailjs/browser';
import { personalInfo } from '../data/personal';
import Faq from './Faq';
import LineReveal from './fx/LineReveal';
import PaperPlane from './fx/PaperPlane';
import Postcard, { Stamp } from './fx/Postcard';
import { ButtonAnchor, Kicker, Reveal, Section, Shell } from './ui';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

// ─────────────────────────────────────────────
// EMAILJS CONFIG — the same account the deployed site sends through.
// The public key is a browser-side credential and is safe to ship.
// ─────────────────────────────────────────────
const EMAILJS_SERVICE_ID = 'service_5rxokx8';
const EMAILJS_TEMPLATE_ID = 'template_3f867zk';
const EMAILJS_PUBLIC_KEY = 'JfWCL7VqanzAZ6JiR';

// Bots fill every field they find; a human never sees this one.
const HONEYPOT = 'company_website';
const MIN_FILL_MS = 3000;

type Fields = { name: string; email: string; message: string };
type FieldErrors = Partial<Record<keyof Fields, string>>;

const EMPTY: Fields = { name: '', email: '', message: '' };

const validate = (data: Fields): FieldErrors => {
  const errors: FieldErrors = {};
  if (!data.name.trim()) errors.name = 'Please tell me your name.';
  if (!data.email.trim()) errors.email = 'An address is required so I can reply.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) {
    errors.email = 'That address looks malformed.';
  }
  if (!data.message.trim()) errors.message = 'The message cannot be empty.';
  return errors;
};

const CHANNELS = [
  { label: 'Email', value: personalInfo.email, href: `mailto:${personalInfo.email}` },
  { label: 'GitHub', value: 'Tanush1206', href: personalInfo.github },
  { label: 'LinkedIn', value: 'tanush-thakran', href: personalInfo.linkedin },
  { label: 'X', value: '@tanush65556130', href: personalInfo.twitter },
];

/** The writing side of the card is up, being sent, stamped, or in the post. */
type Stage = 'writing' | 'sending' | 'stamped' | 'gone';

const NOTE = 'Sent. I will get back to you shortly.';

const ContactPage = () => {
  const [form, setForm] = useState<Fields>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [stage, setStage] = useState<Stage>('writing');
  const [notice, setNotice] = useState<{ bad: boolean; text: string } | null>(null);
  const [over, setOver] = useState(false);
  const [plane, setPlane] = useState<{ x: number; y: number } | null>(null);
  const openedAt = useRef(Date.now());
  const cardRef = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const reduced = usePrefersReducedMotion();

  useEffect(() => () => window.clearTimeout(timer.current), []);

  /** Postmarked, then folded into a plane, and a clean card takes its place. */
  const post = () => {
    setErrors({});
    setNotice({ bad: false, text: NOTE });
    if (reduced) {
      setForm(EMPTY);
      setStage('writing');
      return;
    }
    setStage('stamped');
    timer.current = window.setTimeout(() => {
      const card = cardRef.current?.getBoundingClientRect();
      setStage('gone');
      if (card) setPlane({ x: card.left + card.width / 2, y: card.top + card.height / 2 });
    }, 1000);
  };

  /** Back up to the card, with the pen on the first line. */
  const ask = () => {
    setOver(false);
    cardRef.current?.scrollIntoView({ block: 'center' });
    // Once the card has its writing side up again.
    window.setTimeout(() => document.getElementById('message')?.focus({ preventScroll: true }));
  };

  const landed = () => {
    setPlane(null);
    setForm(EMPTY);
    setStage('writing');
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setNotice(null);
    // Clear a field's error as soon as the visitor starts correcting it.
    setErrors((prev) => (prev[name as keyof Fields] ? { ...prev, [name]: undefined } : prev));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (stage !== 'writing') return;

    // Silently drop obvious bots: they fill in the field nobody can see.
    if (new FormData(event.currentTarget).get(HONEYPOT)) {
      post();
      return;
    }

    const nextErrors = validate(form);
    setErrors(nextErrors);
    const first = (['message', 'name', 'email'] as const).find((field) => nextErrors[field]);
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }

    // Faster than most people can read it. A bot leaves it at that; somebody
    // who had it all ready to paste is asked again and loses nothing.
    if (Date.now() - openedAt.current < MIN_FILL_MS) {
      setNotice({ bad: true, text: 'That was quick! Press “Post it” once more to send it.' });
      return;
    }

    setStage('sending');
    setNotice(null);

    try {
      await emailjs.send(
        EMAILJS_SERVICE_ID,
        EMAILJS_TEMPLATE_ID,
        {
          from_name: form.name,
          from_email: form.email,
          message: form.message,
          to_email: personalInfo.email,
          reply_to: form.email,
        },
        EMAILJS_PUBLIC_KEY,
      );
      post();
    } catch (error) {
      // Say what actually went wrong rather than always blaming config — a
      // visitor hitting a network blip should be told to retry.
      const text = (error as { text?: string })?.text;
      const offline = typeof navigator !== 'undefined' && !navigator.onLine;
      setNotice({
        bad: true,
        text: offline
          ? 'No network connection. Reconnect and try again.'
          : text || 'The mail gateway rejected the message. Please retry, or email me directly.',
      });
      setStage('writing');
    }
  };

  /** What every field on the card has in common. */
  const field = (name: keyof Fields) => ({
    id: name,
    name,
    value: form[name],
    onChange: handleChange,
    // What is being sent can no longer be changed.
    readOnly: stage !== 'writing',
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
    className: 'postcard-line font-chalk',
  });
  const problem = (name: keyof Fields) =>
    errors[name] && (
      <p id={`${name}-error`} className="mt-1.5 text-xs text-red-700">
        {errors[name]}
      </p>
    );

  return (
    <main className="w-full">
      <Section theme="dark" className="overflow-hidden bg-[radial-gradient(60rem_52%_at_68%_46%,#37373e,transparent)]">
        <Shell className="grid grid-cols-1 gap-y-12 pb-24 pt-32 lg:landscape:min-h-[100svh] lg:landscape:grid-cols-12 lg:landscape:items-center lg:landscape:gap-x-12 lg:landscape:pb-16 lg:landscape:pt-28">
          <div className="lg:landscape:col-span-4">
            <Kicker>
              <span className="tabular mr-3 opacity-60">06</span>
              {personalInfo.location} — {personalInfo.timezone}
            </Kicker>
            <LineReveal
              as="h1"
              text="Get in touch"
              immediate
              delay={0.08}
              className="display mt-6 text-[clamp(2.75rem,9vw,5rem)] lg:landscape:text-[clamp(3rem,5.4vw,5.5rem)]"
            />
            <Reveal immediate delay={0.2}>
              <p className="mt-6 max-w-md text-[0.9375rem] leading-relaxed text-muted sm:text-base">{personalInfo.statusText}</p>
            </Reveal>
          </div>

          <div ref={cardRef} className="relative lg:landscape:col-span-8 lg:landscape:row-span-2">
            {stage === 'gone' && (
              <p aria-hidden="true" className="absolute inset-0 grid animate-fade-rise place-items-center text-center font-chalk text-[clamp(1.75rem,4vw,3rem)]">
                {NOTE}
              </p>
            )}
            <Postcard over={over} gone={stage === 'gone'}>
              <form
                data-theme="light"
                onSubmit={handleSubmit}
                noValidate
                className="grid grid-cols-1 gap-x-8 rounded-[0.35rem] bg-bg p-5 text-fg sm:min-h-[30rem] sm:grid-cols-[1.15fr_1fr] sm:grid-rows-[auto_1fr] sm:p-8 lg:min-h-[33rem] lg:gap-x-10 lg:p-10"
              >
                <div aria-hidden="true" className="absolute left-[-9999px] h-px w-px overflow-hidden">
                  <label htmlFor={HONEYPOT}>Company website</label>
                  <input id={HONEYPOT} name={HONEYPOT} type="text" tabIndex={-1} autoComplete="off" />
                </div>

                <div className="flex items-start justify-between gap-4 sm:col-start-2">
                  <p className="font-chalk text-[clamp(1.15rem,6vw,1.5rem)] leading-9">
                    <span className="kicker block !leading-6">To</span>
                    {personalInfo.name}
                    <br />
                    {personalInfo.location}
                  </p>
                  <Stamp marked={stage === 'stamped'} />
                </div>

                <div className="mt-7 flex flex-col sm:col-start-1 sm:row-span-2 sm:row-start-1 sm:mt-0 sm:border-r sm:border-fg/20 sm:pr-8 lg:pr-10">
                  <label htmlFor="message" className="kicker mb-2">
                    Message
                  </label>
                  <textarea {...field('message')} rows={5} placeholder="What would you like to talk about?" className="postcard-line font-chalk sm:flex-1" />
                  {problem('message')}
                </div>

                <div className="mt-7 flex flex-col gap-5 sm:col-start-2 sm:mt-6 sm:justify-end">
                  <div>
                    <label htmlFor="name" className="kicker">
                      Your name
                    </label>
                    <input {...field('name')} type="text" autoComplete="name" placeholder="Jane Doe" />
                    {problem('name')}
                  </div>
                  <div>
                    <label htmlFor="email" className="kicker">
                      Your email
                    </label>
                    <input {...field('email')} type="email" autoComplete="email" placeholder="jane@company.com" />
                    {problem('email')}
                  </div>
                  <button type="submit" disabled={stage !== 'writing'} className="group btn mt-2 justify-center">
                    {stage === 'sending' ? 'Sending…' : stage === 'stamped' ? 'Posted' : 'Post it'}
                    <span aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1">
                      →
                    </span>
                  </button>
                </div>
              </form>
            </Postcard>

            <div className="mt-6 flex min-h-[2.75rem] flex-wrap items-center justify-between gap-x-6 gap-y-2">
              <p role="status" className={`text-sm ${notice?.bad ? 'text-red-400' : ''}`}>
                {notice?.text}
              </p>
              <button type="button" aria-pressed={over} onClick={() => setOver((value) => !value)} className="kicker ml-auto py-3 hover:text-fg">
                {over ? 'Turn back to write ↺' : 'See the picture ↻'}
              </button>
            </div>
          </div>

          <Reveal delay={0.1} className="lg:landscape:col-span-4 lg:landscape:self-end">
            <ul className="border-t border-line">
              {CHANNELS.map((channel) => (
                <li key={channel.label}>
                  <a
                    href={channel.href}
                    target={channel.href.startsWith('mailto:') ? undefined : '_blank'}
                    rel="noopener noreferrer"
                    className="group flex items-baseline justify-between gap-4 border-b border-line py-3.5"
                  >
                    <span className="kicker">{channel.label}</span>
                    <span className="truncate text-sm text-muted transition-colors duration-300 group-hover:text-fg">{channel.value}</span>
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <ButtonAnchor href={personalInfo.resume}>Resume</ButtonAnchor>
              <ButtonAnchor href={personalInfo.portfolio}>Portfolio PDF</ButtonAnchor>
            </div>
          </Reveal>
        </Shell>
        {plane && <PaperPlane from={plane} onGone={landed} />}
      </Section>

      <Section theme="dark" className="overflow-hidden pb-16 pt-10 md:pb-24">
        <Shell>
          <Faq onAsk={ask} />
        </Shell>
      </Section>
    </main>
  );
};

export default ContactPage;
