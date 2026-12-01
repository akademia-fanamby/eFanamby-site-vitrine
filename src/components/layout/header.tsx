import Link from "next/link";
import { LOCALES, LOCALE_INFO, isOpen, type Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/types";
import { path } from "@/lib/paths";
import type { VitrineLanguage, VitrineMenuItem } from "@/lib/vitrine-backend";
import { NAV_KEYS } from "@/lib/site";
import { Logo } from "../logo";
import { Button } from "../ui/button";
import { LanguageMenu } from "./language-menu";
import { MobileMenu } from "./mobile-menu";
import { NavLinks } from "./nav-links";

export function Header({ locale, t, menu, databaseLanguages }: { locale: Locale; t: Messages; menu?: VitrineMenuItem[]; databaseLanguages?: VitrineLanguage[] }) {
  const items = menu ? menu.filter(({ placement }) => placement === "entete") : NAV_KEYS.map((key) => ({ href: path(locale, key), label: t.nav[key] }));
  const languages = databaseLanguages
    ? databaseLanguages.map((language) => ({ ...language, short: language.locale.toUpperCase() }))
    : LOCALES.map((l) => ({ locale: l, label: LOCALE_INFO[l].label, short: LOCALE_INFO[l].short, open: isOpen(l) }));
  const trial = menu ? menu.find(({ placement }) => placement === "entete_bouton") : { href: path(locale, "trial"), label: t.common.trial };

  return (
    <header className="sticky top-0 z-50 bg-navy">
      <div className="wrap flex h-[76px] items-center justify-between gap-6">
        <Link href={path(locale, "home")} aria-label={`${t.meta.siteName} – ${t.nav.home}`} className="shrink-0 text-mint">
          <Logo className="h-[34px] w-auto" />
        </Link>

        <NavLinks items={items} label={t.nav.label} className="max-lg:hidden lg:ml-4 lg:mr-auto xl:ml-[91px]" itemClassName="px-0" />

        <div className="flex items-center gap-[30px] max-lg:hidden lg:max-xl:gap-5">
          <LanguageMenu current={locale} items={languages} label={t.nav.language} soon={t.nav.languageSoon} />
          {trial && <Button href={trial.href} icon="arrow-box" size="nav">{trial.label}</Button>}
        </div>

        <MobileMenu
          items={items}
          navLabel={t.nav.label}
          openLabel={t.nav.openMenu}
          closeLabel={t.nav.closeMenu}
          trial={trial?.label}
          trialHref={trial?.href}
          locale={locale}
          languages={languages}
          languageLabel={t.nav.language}
          languageSoon={t.nav.languageSoon}
        />
      </div>
    </header>
  );
}
