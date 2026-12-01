import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import pg from "pg";

if (!process.env.PGDATABASE) throw new Error("Indiquez une base locale de test avec PGDATABASE.");
const client = new pg.Client();
await client.connect();
const schema = `recette_vitrine_${process.pid}`;
const runFile = async (file) => client.query(await readFile(new URL(file, import.meta.url), "utf8"));
const directory = "db/base/";

try {
  await client.query("BEGIN");
  await client.query(`CREATE SCHEMA ${schema}; SET LOCAL search_path TO ${schema};`);
  for (const file of [
    directory + "tables.sql", "db/references-demo.sql",
    directory + "vues.sql", "db/integration.sql", directory + "06_donnees_test.sql",
  ]) await runFile(file);
  await client.query("INSERT INTO t_politique_demande (conservation_mois, version_consentement) VALUES (12, '1')");
  // Le test historique doit garder la même échéance, même lors des fins de mois.
  await client.query("UPDATE t_demande SET date_creation = now() - interval '11 months' WHERE email='limite.non.atteinte@exemple.test'");
  const { rows: results } = await runFile(directory + "verification_vues.sql");
  assert.equal(results.length, 54);
  assert.deepEqual(results.filter(({ resultat }) => resultat !== "OK"), []);
  console.info("54 contrôles des vues réussis.");

  const { rows: [prior] } = await client.query("SELECT count(*)::int AS n FROM v_demande_a_purger");
  await client.query("UPDATE t_langue SET par_defaut=false WHERE par_defaut");
  const { rows: [independent] } = await client.query("SELECT count(*)::int AS n FROM v_demande_a_purger");
  assert.equal(prior.n, 3);
  assert.equal(independent.n, prior.n);
  await client.query("SAVEPOINT invalid_retention");
  await assert.rejects(client.query("UPDATE t_politique_demande SET conservation_mois=-1"), { code: "23514" });
  await client.query("ROLLBACK TO SAVEPOINT invalid_retention");
  await assert.rejects(client.query("UPDATE t_politique_demande SET conservation_mois=2147483647"), { code: "23514" });
  await client.query("ROLLBACK TO SAVEPOINT invalid_retention");

  await client.query("UPDATE t_offre SET prix=2147483647 WHERE cle='club_coach'");
  const { rows: [price] } = await client.query("SELECT prix_affiche FROM v_vitrine_offre WHERE langue='fr' AND cle='club_coach'");
  assert.equal(price.prix_affiche, "2.147.483.647 Ar");
  const { rows: [legacy] } = await client.query("SELECT texte FROM v_vitrine_tableau WHERE langue='fr' AND ligne_ordre=2 AND offre_cle='club_coach'");
  assert.equal(legacy.texte, "Annotation de données");
  console.info("Purge indépendante des traductions, durée hors limites refusée et prix maximal affiché.");
} finally {
  await client.query("ROLLBACK");
  await client.end();
}
