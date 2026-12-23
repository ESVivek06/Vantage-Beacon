'use client';

import { useState, useEffect } from 'react';
import { X } from 'lucide-react';

const COOKIE_KEY = 'vb_consent_dismissed';

export function ConsentNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const dismissed = document.cookie.split('; ').some((c) => c.startsWith(`${COOKIE_KEY}=1`));
      if (!dismissed) setVisible(true);
    }
  }, []);

  function dismiss() {
    // ICO-compliant: session-level acknowledgement, no pre-tick
    document.cookie = `${COOKIE_KEY}=1; path=/; max-age=31536000; SameSite=Lax`;
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div
      role="banner"
      aria-label="Cookie and data notice"
      className="bg-neutral-900 text-white text-xs px-4 py-2.5 flex items-center justify-between gap-4"
    >
      <p className="flex-1">
        We use cookies and match data to personalise your dashboard. Skills and preferences are
        used for AI suggestions — no sensitive attributes are processed client-side.{' '}
        <a href="/privacy" className="underline hover:no-underline">
          Privacy policy
        </a>
      </p>
      <button
        onClick={dismiss}
        aria-label="Dismiss cookie notice"
        className="shrink-0 p-1 rounded hover:bg-white/10 transition-colors"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
