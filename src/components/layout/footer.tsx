import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/types";
import { path } from "@/lib/paths";
import { getContact } from "@/lib/coordonnees";
import { getMenu, type MenuLink } from "@/lib/menu";
import { FacebookFill, LinkedinFill } from "../icons";
import { Logo } from "../logo";

/** Un lien du menu : une page du site (Link) ou un autre site (nouvel onglet, sans transmettre la page d'origine). */
function MenuItemLink({ link, className }: { link: MenuLink; className: string }) {
  if (link.external) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" className={className}>
        {link.label}
      </a>
    );
  }
  return (
    <Link href={link.href} className={className}>
      {link.label}
    </Link>
  );
}

export async function Footer({ locale, t }: { locale: Locale; t: Messages }) {
  // Étape 10.1 : les liens du pied de page et les liens légaux viennent du menu du back-office (secours : le menu du code).
  const { footer: links, legal } = await getMenu(locale, t);
  // Étape 10.2 : les liens Facebook et LinkedIn viennent des coordonnées du back-office (secours : celles du code).
  const contact = await getContact();
  // href typé « string » : un lien Facebook vide reste possible et s'affiche alors sans lien.
  const social: { name: string; href: string; Icon: typeof FacebookFill }[] = [
    { name: t.footer.facebook, href: contact.facebookHref, Icon: FacebookFill },
    { name: t.footer.linkedin, href: contact.linkedinHref, Icon: LinkedinFill },
  ];

  return (
    <footer className="rounded-t-[24px] bg-navy text-mint">
      <div className="wrap grid grid-cols-[1fr_auto] items-center gap-x-10 pb-[35px] pt-10 max-md:grid-cols-1 max-md:gap-y-5">
        <Link href={path(locale, "home")} aria-label={`${t.meta.siteName} – ${t.nav.home}`} className="w-fit">
          <Logo className="h-7 w-auto" />
        </Link>
        <p className="m-0 text-[12px] text-mint/70 md:text-right">{t.meta.slogan}</p>

        <nav aria-label={t.footer.label} className="mt-[18px] max-md:mt-0">
          <ul className="flex flex-wrap gap-x-[18px] gap-y-2 text-[13px] font-semibold max-md:gap-y-0">
            {links.map((l) => (
              <li key={l.href}>
                <MenuItemLink link={l} className="hover:underline max-md:block max-md:py-2.5" />
              </li>
            ))}
          </ul>
        </nav>
        <ul className="mt-[18px] flex gap-5 text-[13px] font-semibold max-md:mt-0">
          {social.map(({ name, href, Icon }) => (
            <li key={name}>
              {href ? (
                <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:underline max-md:py-2.5">
                  <Icon size={16} />
                  {name}
                </a>
              ) : (
                <span className="flex items-center gap-1.5">
                  <Icon size={16} />
                  {name}
                </span>
              )}
            </li>
          ))}
        </ul>

        <div className="mt-[16px] text-[12px] leading-[1.6] text-mint/60 md:col-span-2 max-md:mt-0">
          <ul className="flex flex-wrap gap-x-1">
            {legal.map((l, i) => (
              <li key={l.href}>
                <MenuItemLink link={l} className="hover:underline max-md:inline-block max-md:py-2" />
                {i < legal.length - 1 && <span aria-hidden="true"> ·</span>}
              </li>
            ))}
          </ul>
          <p className="m-0">{t.footer.copyright}</p>
        </div>
      </div>
    </footer>
  );
}
