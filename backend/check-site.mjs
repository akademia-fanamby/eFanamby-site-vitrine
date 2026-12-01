import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright";
import pg from "pg";

const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3100";
const api = process.env.VITRINE_BACKEND_URL;
if (!process.env.PGDATABASE || !api || !process.env.VITRINE_API_TOKEN || process.env.MAIL_DRY_RUN !== "1") {
  throw new Error("La recette requiert la base locale de démonstration, un backend et MAIL_DRY_RUN=1.");
}
const client = new pg.Client();
await client.connect();
const browser = await chromium.launch();
const page = await browser.newPage();
const email = `recette-${randomUUID()}@example.test`;
const basePath = ["home", "heroText"];
const marker = "Une modification PostgreSQL visible au navigateur.";
let changed = false;
let previous;

async function go(path) {
  const pageResponse = await page.goto(new URL(path, base).href);
  assert.equal(pageResponse?.status(), 200, path);
}

try {
  const auth = { authorization: `Bearer ${process.env.VITRINE_API_TOKEN}` };
  assert.equal((await fetch(`${api}/content/fr`)).status, 401);
  for (const locale of ["fr", "en", "mg", "es"]) {
    const response = await fetch(`${api}/content/${locale}`, { headers: auth });
    const seed = (await import(`../src/i18n/messages/${locale}.ts`))[locale];
    assert.equal(response.status, 200);
    const content = await response.json();
    assert.deepEqual(content.messages, seed);
    assert.deepEqual([content.pages.length, content.menu.length, Object.keys(content.photos).length], [9, 13, 13]);
    for (const { slug } of content.pages) await go(`/${locale}${slug === "/" ? "" : slug}`);
  }
  console.info("36 routes ouvertes et 4 dictionnaires identiques.");

  previous = (await client.query(`
    SELECT c.id,c.valeur,o.prix FROM t_message_vitrine m
    JOIN t_contenu c ON c.texte_id=m.texte_id JOIN t_langue l ON l.id=c.langue_id
    CROSS JOIN t_offre o WHERE m.chemin=$1 AND l.code='fr' AND o.cle='club_coach'
  `, [basePath])).rows[0];
  assert.ok(previous);
  await client.query("BEGIN");
  try {
    await client.query("UPDATE t_contenu SET valeur=$1 WHERE id=$2", [marker, previous.id]);
    await client.query("UPDATE t_offre SET prix=151321 WHERE cle='club_coach'");
    await client.query("COMMIT");
    changed = true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }

  await go("/fr");
  await page.getByText(marker, { exact: true }).waitFor();
  await go("/fr/tarifs");
  await page.getByText("151.321 Ar", { exact: true }).waitFor();
  await page.getByRole("cell", { name: "151.321 Ar /match", exact: true }).waitFor();
  await page.getByRole("cell", { name: "Annotation des données de match", exact: true }).waitFor();
  await page.getByText("Annotation de données", { exact: true }).waitFor();
  const answer = page.locator('details[name="faq-tarifs"]').first();
  await answer.locator("summary").click();
  await answer.getByText(/151\.321 Ar/).waitFor();
  console.info("Le contenu et le prix modifiés en SQL sont visibles sans reconstruction.");

  await go("/fr/contact");
  await page.locator('input[name="name"]').fill("Recette PostgreSQL");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('textarea[name="message"]').fill("Enregistrement vérifié de bout en bout.");
  await page.getByRole("checkbox").check();
  await page.waitForTimeout(2200); // Seuil anti-automatisation du formulaire existant.
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await page.getByRole("status").waitFor();
  const { rows } = await client.query(`
    SELECT d.type_demande_code, d.statut_demande_code, d.consentement, d.version_consentement,
           l.code AS langue, d.page_origine
    FROM t_demande d JOIN t_langue l ON l.id=d.langue_id WHERE d.email=$1
  `, [email]);
  assert.deepEqual(rows, [{
    type_demande_code: "contact", statut_demande_code: "nouveau", consentement: true,
    version_consentement: "1", langue: "fr", page_origine: "/fr/contact",
  }]);
  console.info("Formulaire envoyé au backend puis relu dans PostgreSQL.");
} finally {
  try {
    if (changed) {
      await client.query("UPDATE t_contenu SET valeur=$1 WHERE id=$2 AND valeur=$3", [previous.valeur, previous.id, marker]);
      await client.query("UPDATE t_offre SET prix=$1 WHERE cle='club_coach' AND prix=151321", [previous.prix]);
    }
    await client.query("DELETE FROM t_demande WHERE email=$1", [email]);
  } finally {
    await browser.close();
    await client.end();
  }
}
