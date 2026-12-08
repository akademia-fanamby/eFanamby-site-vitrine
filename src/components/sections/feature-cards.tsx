"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, FeatureIcons } from "@/components/icons";
import { choisirIcone } from "@/lib/icones-fonctionnalites";

/** `icon` : le nom d'icône de la carte (back-office) ; absent ou inconnu, la carte prend l'icône de sa position (voir lib/icones-fonctionnalites.ts). `key` : clé stable (le numéro de l'élément) ; absente, le titre sert de clé. */
type Item = { key?: string | number; title: string; text: string; details: readonly string[]; icon?: string | null };

/** Hauteur qu'une carte demande une fois ouverte : marges + pastille + titre + texte + détail (le détail replié garde sa hauteur naturelle dans scrollHeight). */
function openHeight(li: HTMLElement): number {
  const px = (el: Element, prop: "paddingTop" | "paddingBottom" | "marginTop") => parseFloat(getComputedStyle(el)[prop]) || 0;
  const q = (sel: string) => li.querySelector<HTMLElement>(sel);
  const body = q(".fc-body");
  const text = q(".fc-text");
  const more = q(".fc-more-in");
  if (!body || !text || !more) return 0;
  return px(li, "paddingTop") + (q(".fc-tile")?.offsetHeight ?? 0) + px(body, "paddingTop") + (q(".fc-head")?.offsetHeight ?? 0) + px(text, "marginTop") + text.offsetHeight + more.scrollHeight + px(li, "paddingBottom");
}

/**
 * Grille des fonctionnalités (page Fonctionnalités). Modèle Figma du 23/11 : carte #DDECF4 au repos, violette quand elle est ouverte.
 *
 * - Ordinateur (souris) : la carte s'ouvre au survol, et aussi quand elle prend le focus au clavier (Tab). Tout est géré par le CSS (.fc dans globals.css).
 *   Un clic sur la carte (flèche comprise) l'« épingle » : elle reste sur son détail même quand la souris la quitte. Un second clic la referme tout de suite (même souris dessus) ;
 *   un clic sur une autre carte déplace l'épinglage. Après un second clic, la carte reste fermée jusqu'à ce que la souris la quitte (`data-closed`).
 * - Tactile (téléphone, tablette) : un clic ouvre la carte, un second clic la referme ; une seule carte est ouverte à la fois. C'est `data-open` qui l'indique (le même état sert à l'épinglage sur ordinateur).
 * - Le texte détaillé est toujours dans la page (il est seulement replié) : Google et les lecteurs d'écran le lisent, carte ouverte ou non.
 */
export function FeatureCards({ items }: { items: readonly Item[] }) {
  const [open, setOpen] = useState<number | null>(null);
  // Carte refermée par un second clic alors que la souris (ou le focus) est encore dessus : elle reste fermée jusqu'à ce que la souris la quitte,
  // sinon le survol la rouvrirait aussitôt et le second clic n'aurait aucun effet visible.
  const [calm, setCalm] = useState<number | null>(null);
  const grid = useRef<HTMLUListElement>(null);
  const toggle = (i: number) => {
    if (open === i) {
      setOpen(null);
      setCalm(i);
    } else {
      setOpen(i);
      setCalm(null);
    }
  };
  const release = (i: number) => setCalm((c) => (c === i ? null : c));

  // Toutes les cartes prennent la hauteur de la plus chargée une fois ouverte (selon la langue et la largeur de l'écran) :
  // aucune carte ne grandit au survol, les espacements restent ceux du modèle. Sans JavaScript, le CSS garde les 305 px du modèle.
  useEffect(() => {
    const ul = grid.current;
    if (!ul) return;
    const fit = () => {
      const need = Math.max(0, ...[...ul.querySelectorAll<HTMLElement>(":scope > .fc")].map(openHeight));
      ul.style.setProperty("--fc-need", `${Math.ceil(need)}px`);
    };
    fit();
    let width = ul.clientWidth;
    const observer = new ResizeObserver(() => {
      if (ul.clientWidth === width) return;
      width = ul.clientWidth;
      fit();
    });
    observer.observe(ul);
    void document.fonts?.ready.then(fit);
    return () => observer.disconnect();
  }, []);

  return (
    <ul ref={grid} className="mt-[56px] grid grid-cols-3 gap-9 [grid-auto-rows:1fr] max-xl:gap-6 max-[1100px]:grid-cols-2 max-md:mt-8 max-md:grid-cols-1 max-md:gap-4">
      {items.map((item, i) => {
        const Icon = FeatureIcons[choisirIcone(item.icon, i)];
        const isOpen = open === i;
        return (
          <li key={item.key ?? item.title} data-reveal data-reveal-delay={i % 3} data-open={isOpen} data-closed={calm === i} className="fc" onMouseLeave={() => release(i)}>
            <span aria-hidden="true" className="fc-tile">
              <Icon size={28} />
            </span>
            <div className="fc-body">
              <div className="fc-head">
                <h3 className="fc-title">
                  <button type="button" className="fc-btn" aria-expanded={isOpen} aria-controls={`fc-more-${i}`} onClick={() => toggle(i)} onBlur={() => release(i)}>
                    {item.title}
                  </button>
                </h3>
                <span aria-hidden="true" className="fc-arrows">
                  <ArrowUpRight size={32} className="fc-ar fc-ar-up" />
                  <ArrowDownLeft size={32} className="fc-ar fc-ar-down" />
                </span>
              </div>
              <p className="fc-text">{item.text}</p>
              <div id={`fc-more-${i}`} className="fc-more">
                <div className="fc-more-in">
                  {item.details.length > 0 && (
                    <ul className="fc-list">
                      {item.details.map((d, j) => (
                        <li key={`${j}-${d}`}>{d}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
