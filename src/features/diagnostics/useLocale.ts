import { useEffect, useState } from 'react';
import { toLocale, type Locale } from '../../../shared/diagnostics';
import { STRINGS } from './i18n';

const KEY = 'techmall.locale';

function initial(): Locale {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return toLocale(saved);
  } catch {
    // storage blocked
  }
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('sw') ? 'sw-KE' : 'en-KE';
}

/** Language for Smart Diagnostics. Also sent with each session so the AI answers in it. */
export function useLocale() {
  const [locale, setLocale] = useState<Locale>(initial);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, locale);
    } catch {
      // ignore
    }
  }, [locale]);
  return { locale, setLocale, t: STRINGS[locale] };
}
