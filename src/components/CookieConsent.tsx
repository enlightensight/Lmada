'use client';

/**
 * Cookie banner and preference centre. Content and behaviour match the main Lambda website (CookieYes: same
 * wording and categories, a pushdown preference centre, GDPR: optional categories stay off until the visitor opts
 * in); the look follows this site's cards (white card, 10px corners, orange top accent, navy text, site buttons).
 * The choice is stored in the same `cookieyes-consent` cookie the main site uses (src/lib/consent.ts), so it is
 * shared between the two sites.
 */
import { useEffect, useState } from 'react';
import { ChevronDown, Cookie, X } from 'lucide-react';
import {
  CONSENT_CATEGORIES,
  CONSENT_TEXT,
  COOKIE_POLICY_URL,
  PRIVACY_POLICY_URL,
  type ConsentCategory,
} from '@/data/privacy';
import { OPEN_PREFERENCES_EVENT, getConsent, saveConsent, useConsent } from '@/lib/consent';

const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue';
const outlineBtn = `inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-[10px] border border-brand-navy text-brand-navy bg-white hover:bg-brand-navy hover:text-white font-medium text-xs uppercase tracking-wider transition-all ${focusRing}`;
const primaryBtn = `inline-flex items-center justify-center px-5 py-2.5 rounded-[10px] bg-brand-yellow hover:bg-brand-yellow-hover text-black font-semibold text-xs uppercase tracking-wider shadow-md hover:shadow-lg transition-all ${focusRing}`;
const linkClass = 'text-brand-blue underline underline-offset-2 hover:text-brand-blue-hover';

type Choices = Record<ConsentCategory, boolean>;

export default function CookieConsent() {
  const consent = useConsent();
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [reopened, setReopened] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [expanded, setExpanded] = useState<ConsentCategory | null>(null);
  const [choices, setChoices] = useState<Choices>(() => ({
    necessary: true,
    functional: false,
    analytics: false,
    performance: false,
    advertisement: false,
  }));

  const openPreferences = () => {
    setChoices({ ...getConsent().categories });
    setPrefsOpen(true);
    setReopened(true);
  };

  // The footer's "Cookie Settings" link reopens the preferences
  useEffect(() => {
    const open = () => openPreferences();
    document.addEventListener(OPEN_PREFERENCES_EVENT, open);
    return () => document.removeEventListener(OPEN_PREFERENCES_EVENT, open);
  }, []);

  if (!consent) return null; // server render / hydration: the cookie is only known in the browser

  const visible = consent.action !== 'yes' || reopened;
  const close = () => {
    setPrefsOpen(false);
    setReopened(false);
  };
  const choose = (mode: 'all' | 'reject' | 'custom' | 'close') => {
    saveConsent(mode, mode === 'custom' ? choices : undefined);
    close();
  };

  if (!visible) {
    return (
      <button
        type="button"
        onClick={openPreferences}
        aria-label={CONSENT_TEXT.revisit}
        title={CONSENT_TEXT.revisit}
        className={`fixed bottom-4 left-4 z-[55] w-11 h-11 rounded-full bg-white border border-neutral-200 text-brand-blue shadow-lg flex items-center justify-center hover:border-brand-blue hover:scale-105 transition-all ${focusRing}`}
      >
        <Cookie className="w-5 h-5" />
      </button>
    );
  }

  return (
    <section
      role="region"
      aria-label="Cookie consent"
      className="fixed inset-x-3 bottom-3 sm:inset-x-5 sm:bottom-5 z-[60] flex justify-center pointer-events-none select-none"
    >
      <div className="pointer-events-auto relative w-full max-w-[1100px] rounded-[10px] border border-neutral-200/90 bg-white/95 backdrop-blur-xl shadow-2xl overflow-hidden text-neutral-900">
        {/* orange top accent, as on the site's cards */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-brand-yellow" />

        {prefsOpen && (
          <div className="max-h-[55vh] overflow-y-auto border-b border-neutral-200">
            <div className="px-5 sm:px-7 pt-7 pb-5">
              <div className="flex items-start justify-between gap-4">
                <h2 className="text-lg font-semibold tracking-tight">{CONSENT_TEXT.preferencesTitle}</h2>
                <button
                  type="button"
                  onClick={() => setPrefsOpen(false)}
                  aria-label="Collapse preferences"
                  className={`p-1 -m-1 rounded-md text-neutral-500 hover:text-neutral-900 ${focusRing}`}
                >
                  <ChevronDown className="w-5 h-5" />
                </button>
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-neutral-600">
                {CONSENT_TEXT.preferencesIntro}
                {showMore && <> {CONSENT_TEXT.preferencesMore}</>}{' '}
                <button type="button" onClick={() => setShowMore((v) => !v)} className={`${linkClass} font-medium`}>
                  {showMore ? 'Show less' : 'Show more'}
                </button>
              </p>

              <ul className="mt-5 flex flex-col gap-3">
                {CONSENT_CATEGORIES.map((cat) => {
                  const isOpen = expanded === cat.slug;
                  const panelId = `cookie-cat-${cat.slug}`;
                  return (
                    <li key={cat.slug} className="rounded-[10px] border border-neutral-200 bg-neutral-50 p-4">
                      <div className="flex items-center justify-between gap-4">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-controls={panelId}
                          onClick={() => setExpanded(isOpen ? null : cat.slug)}
                          className={`flex items-center gap-2 text-left text-sm font-semibold text-neutral-900 rounded-md ${focusRing}`}
                        >
                          <ChevronDown className={`w-4 h-4 shrink-0 text-brand-blue transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                          {cat.name}
                        </button>
                        {cat.slug === 'necessary' ? (
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-blue">{CONSENT_TEXT.alwaysActive}</span>
                        ) : (
                          <button
                            type="button"
                            role="switch"
                            aria-checked={choices[cat.slug]}
                            aria-label={cat.name}
                            onClick={() => setChoices((c) => ({ ...c, [cat.slug]: !c[cat.slug] }))}
                            className={`relative w-10 h-[22px] rounded-full transition-colors shrink-0 ${choices[cat.slug] ? 'bg-brand-blue' : 'bg-neutral-300'} ${focusRing}`}
                          >
                            <span
                              className={`absolute top-[3px] left-[3px] w-4 h-4 rounded-full bg-white shadow transition-transform ${choices[cat.slug] ? 'translate-x-[18px]' : ''}`}
                            />
                          </button>
                        )}
                      </div>
                      <p className="mt-1.5 pl-6 text-[13px] leading-relaxed text-neutral-600">{cat.description}</p>
                      {isOpen && (
                        <div id={panelId} className="mt-3 ml-6 rounded-[10px] border border-neutral-200 bg-white p-3 text-[12px] leading-relaxed text-neutral-700">
                          {cat.cookies.length === 0 ? (
                            <p className="text-neutral-500">{CONSENT_TEXT.noCookies}</p>
                          ) : (
                            <dl className="space-y-3">
                              {cat.cookies.map((c) => (
                                <div key={c.name} className="grid grid-cols-[90px_1fr] gap-x-3 gap-y-1">
                                  <dt className="font-semibold text-neutral-900">Cookie</dt>
                                  <dd>{c.name}</dd>
                                  <dt className="font-semibold text-neutral-900">Duration</dt>
                                  <dd>{c.duration}</dd>
                                  <dt className="font-semibold text-neutral-900">Description</dt>
                                  <dd>{c.description}</dd>
                                </div>
                              ))}
                            </dl>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>

              <div className="mt-5 flex flex-wrap gap-3 justify-end">
                <button type="button" className={outlineBtn} onClick={() => choose('reject')}>
                  {CONSENT_TEXT.rejectAll}
                </button>
                <button type="button" className={outlineBtn} onClick={() => choose('custom')}>
                  {CONSENT_TEXT.savePreferences}
                </button>
                <button type="button" className={primaryBtn} onClick={() => choose('all')}>
                  {CONSENT_TEXT.acceptAll}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className={`relative px-5 sm:px-7 ${prefsOpen ? 'pt-5' : 'pt-7'} pb-5 flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-8`}>
          <button
            type="button"
            onClick={() => (consent.action === 'yes' ? close() : choose('close'))}
            aria-label="Close"
            className={`absolute right-3 ${prefsOpen ? 'top-3' : 'top-5'} p-1.5 rounded-md text-neutral-400 hover:text-neutral-900 ${focusRing}`}
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex-1 flex items-start gap-3.5 pr-8 lg:pr-0">
            <div className="hidden sm:flex w-10 h-10 shrink-0 rounded-[10px] bg-sky-50 border border-sky-100 items-center justify-center text-brand-blue">
              <Cookie className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-tight">{CONSENT_TEXT.bannerTitle}</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-neutral-600">
                {CONSENT_TEXT.bannerText}{' '}
                <a href={COOKIE_POLICY_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  Cookie Policy
                </a>
                {' · '}
                <a href={PRIVACY_POLICY_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  Privacy Policy
                </a>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0 lg:pr-8">
            <button
              type="button"
              className={outlineBtn}
              aria-expanded={prefsOpen}
              onClick={() => (prefsOpen ? setPrefsOpen(false) : openPreferences())}
            >
              {CONSENT_TEXT.customize}
              <ChevronDown className={`w-4 h-4 transition-transform ${prefsOpen ? 'rotate-180' : ''}`} />
            </button>
            <button type="button" className={outlineBtn} onClick={() => choose('reject')}>
              {CONSENT_TEXT.rejectAll}
            </button>
            <button type="button" className={primaryBtn} onClick={() => choose('all')}>
              {CONSENT_TEXT.acceptAll}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/** "Cookie Settings" link (footer): reopens the preference centre. */
export function CookieSettingsLink({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => document.dispatchEvent(new Event(OPEN_PREFERENCES_EVENT))}>
      Cookie Settings
    </button>
  );
}
