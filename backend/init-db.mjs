import { readFile } from "node:fs/promises";
import pg from "pg";
import { LOCALES } from "../src/i18n/config.ts";
import { CONTACT, PAGES } from "../src/lib/site.ts";
import { writePresentation } from "./presentation.mjs";

const source = Object.fromEntries(await Promise.all(LOCALES.map(async (locale) => [
  locale, (await import(`../src/i18n/messages/${locale}.ts`))[locale],
])));
const fr = source.fr;
const { Client } = pg;
if (!process.env.PGDATABASE) throw new Error("Indiquez une base de démonstration vide avec PGDATABASE.");
const client = new Client();
await client.connect();

const query = (sql, params) => client.query(sql, params);
const id = async (sql, params) => (await query(sql, params)).rows[0].id;
const localeIds = new Map();
const textIds = new Map();

async function translated(values) {
  const textId = await id("INSERT INTO t_texte DEFAULT VALUES RETURNING id");
  for (const [locale, value] of Object.entries(values)) {
    if (value === null) continue;
    if (typeof value !== "string") throw new Error("Un texte du site doit être une chaîne ou null.");
    await query("INSERT INTO t_contenu (texte_id, langue_id, valeur) VALUES ($1,$2,$3)", [
      textId, localeIds.get(locale), value,
    ]);
  }
  return textId;
}

function at(object, path) {
  return path.reduce((value, key) => value[key], object);
}

function translations(path, transform = (value) => value) {
  return Object.fromEntries(LOCALES.map((locale) => [locale, transform(at(source[locale], path))]));
}

function tableCell(value) {
  if (value.startsWith("yes:")) return ["oui_texte", value.slice(4).trim()];
  const type = { yes: "oui", no: "non", empty: "vide" }[value];
  return type ? [type, null] : ["texte", value];
}

const offerKeys = ["club_coach", "medias", "federations", "scouting"];
const factPaths = {
  "home.stats.0.value": "matchs_analyses",
  "home.stats.1.value": "indicateurs",
  "references.stats.0.value": "matchs_pfl_chan",
  "references.stats.1.value": "indicateurs",
};

async function importMessages(value, path = []) {
  const key = path.join(".");
  if (key in factPaths || ["pricing.plans", "pricing.rows", "pricing.tableHeads"].includes(key)) return;
  if (value !== null && typeof value === "object") {
    for (const [part, child] of Object.entries(value)) await importMessages(child, [...path, part]);
    return;
  }
  const texts = translations(path);
  if (key === "pricing.faq.0.a") {
    for (const locale of LOCALES) {
      for (const [i, offer] of source[locale].pricing.plans.entries()) {
        texts[locale] = texts[locale].replace(offer.price, `{prix:${offerKeys[i]}}`);
      }
    }
  }
  const textId = await translated(texts);
  textIds.set(key, textId);
  await query("INSERT INTO t_message_vitrine (chemin, texte_id) VALUES ($1,$2)", [path, textId]);
}

const sqlDirectory = "db/base/";
try {
  await query("BEGIN");
  const occupied = await query("SELECT EXISTS (SELECT FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r','v','p','m','f')) AS present");
  if (occupied.rows[0].present) throw new Error("La base contient déjà des tables ou des vues.");
  for (const file of [`${sqlDirectory}tables.sql`, "db/references-demo.sql", `${sqlDirectory}vues.sql`, "db/integration.sql"]) {
    await query(await readFile(new URL(file, import.meta.url), "utf8"));
  }
  for (const locale of (await query("SELECT id, code FROM t_langue")).rows) localeIds.set(locale.code, locale.id);
  await importMessages(fr);

  const pages = new Map();
  for (const [page, path] of Object.entries(PAGES)) {
    const title = page === "home" ? "meta.homeTitle" : `seo.${page}.title`;
    const description = page === "home" ? "meta.homeDescription" : `seo.${page}.description`;
    pages.set(page, await id(`
      INSERT INTO t_page (type_page_code, slug, seo_titre_id, seo_description_id, indexable, statut_code)
      VALUES ($1,$2,$3,$4,$5,'publie') RETURNING id
    `, [page, path || "/", textIds.get(title), textIds.get(description), !["legal", "terms", "privacy"].includes(page)]));
  }

  for (const [key, fact] of Object.entries(factPaths)) {
    const values = Object.values(translations(key.split(".")));
    const match = /^([+]?)(\d+)$/.exec(values[0]);
    if (!match || !values.every((value) => value === values[0])) throw new Error(`Chiffre incohérent : ${key}`);
    await query("INSERT INTO t_chiffre (cle, valeur, prefixe) VALUES ($1,$2,$3) ON CONFLICT (cle) DO NOTHING", [
      fact, Number(match[2]), match[1] || null,
    ]);
  }

  const offers = [];
  if (fr.pricing.plans.length !== offerKeys.length) throw new Error("Catalogue et clés d’offres désalignés.");
  for (const [i, key] of offerKeys.entries()) {
    const path = ["pricing", "plans", i];
    const prices = Object.values(translations([...path, "price"]));
    const price = Number(prices[0].replaceAll(".", "").replace(" Ar", ""));
    if (!Number.isInteger(price) || !prices.every((value) => value === prices[0])) throw new Error(`Prix incohérent : ${key}`);
    const compare = translations(["pricing", "rows", 1, "cells", i]);
    const card = translations([...path, "offer"]);
    const compareId = LOCALES.some((locale) => card[locale] !== compare[locale]) ? await translated(compare) : null;
    const offer = await id(`
      INSERT INTO t_offre (cle, nom_id, prix, devise_code, unite_id, type_offre_id, ordre, statut_code, libelle_comparatif_id)
      VALUES ($1,$2,$3,'MGA',$4,$5,$6,'publie',$7) RETURNING id
    `, [key, await translated(translations([...path, "tag"])), price,
      await translated(translations([...path, "unit"])), await translated(card), i + 1, compareId]);
    offers.push(offer);
    for (const index of fr.pricing.plans[i].features.keys()) {
      await query("INSERT INTO t_offre_fonctionnalite (offre_id, ordre, texte_id) VALUES ($1,$2,$3)", [
        offer, index + 1, await translated(translations([...path, "features", index])),
      ]);
    }
  }

  const block = await id(`
    INSERT INTO t_bloc (page_id, type_bloc_code, ordre, statut_code, titre_id) VALUES ($1,'tableau_offres',1,'publie',$2) RETURNING id
  `, [pages.get("pricing"), textIds.get("pricing.tableTitle")]);
  for (const index of fr.pricing.rows.keys()) {
    const path = ["pricing", "rows", index];
    const calculation = index === 0 ? "prix" : index === 1 ? "offre" : null;
    const row = await id(`
      INSERT INTO t_tableau_ligne (bloc_id, libelle_id, type_calcul_code, ordre) VALUES ($1,$2,$3,$4) RETURNING id
    `, [block, await translated(translations([...path, "label"])), calculation, index + 1]);
    if (calculation) continue;
    for (const [i, offer] of offers.entries()) {
      const cells = translations([...path, "cells", i], tableCell);
      const [type] = cells.fr;
      if (!Object.values(cells).every(([kind]) => kind === type)) throw new Error(`Type de cellule incohérent : ${index}/${i}`);
      const text = ["texte", "oui_texte"].includes(type)
        ? await translated(Object.fromEntries(LOCALES.map((locale) => [locale, cells[locale][1]]))) : null;
      await query("INSERT INTO t_tableau_cellule (ligne_id, offre_id, type_cellule_code, texte_id) VALUES ($1,$2,$3,$4)", [row, offer, type, text]);
    }
  }

  const contacts = [
    ["email", CONTACT.email, `mailto:${CONTACT.email}`, null],
    ["linkedin", CONTACT.linkedinDisplay, CONTACT.linkedinHref, 2],
    ["whatsapp", CONTACT.whatsappDisplay, CONTACT.whatsappHref, null],
    ["facebook", CONTACT.facebookDisplay, CONTACT.facebookHref, 1],
  ];
  for (const [index, [type, label, link, footerOrder]] of contacts.entries()) {
    const contact = await id("INSERT INTO t_coordonnee (type_coordonnee_code, libelle, lien) VALUES ($1,$2,$3) RETURNING id", [type, label, link || null]);
    await query("INSERT INTO t_coordonnee_emplacement (coordonnee_id, emplacement_code, ordre) VALUES ($1,'contact',$2)", [contact, index + 1]);
    if (footerOrder) await query("INSERT INTO t_coordonnee_emplacement (coordonnee_id, emplacement_code, ordre) VALUES ($1,'pied',$2)", [contact, footerOrder]);
  }
  await writePresentation(client);
  await query("INSERT INTO t_politique_demande (conservation_mois, version_consentement) VALUES (12,'1')");
  await query("COMMIT");
  console.info(`Base ${process.env.PGDATABASE} initialisée (${textIds.size} clés éditoriales).`);
} finally {
  await client.end();
}
