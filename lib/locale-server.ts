import { cookies } from "next/headers";
import { isLocale, translate, type Locale } from "@/lib/i18n";

export const LOCALE_COOKIE = "mediai_locale";

export function getLocale(): Locale {
  const value = cookies().get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : "en";
}

export function getT() {
  const locale = getLocale();
  return {
    locale,
    t: (key: string, vars?: Record<string, string | number>) => translate(locale, key, vars),
  };
}
