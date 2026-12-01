import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";
import pg from "pg";
import { FORM_KINDS, validate } from "../src/lib/validation.ts";
import { readContent } from "./content.mjs";

const { Pool } = pg;
const port = Number(process.env.VITRINE_API_PORT ?? 4316);
const token = process.env.VITRINE_API_TOKEN;
if (!token || !process.env.PGDATABASE) throw new Error("PGDATABASE et VITRINE_API_TOKEN sont requis.");
const authorization = Buffer.from(`Bearer ${token}`);
const pool = new Pool({ max: 5, connectionTimeoutMillis: 3000, statement_timeout: 4000 });
pool.on("error", (error) => console.error("PostgreSQL indisponible", error.code));

const requestTypes = { contact: "contact", trial: "essai", demo: "demo" };
const writeRequest = `
  INSERT INTO t_demande (
    type_demande_code, nom, structure, email, message, langue_id, page_origine,
    consentement, date_consentement, version_consentement, statut_demande_code
  )
  SELECT $1,$2,NULLIF($3,''),$4,NULLIF($5,''),l.id,NULLIF($6,''),TRUE,now(),p.version_consentement,'nouveau'
  FROM t_langue l CROSS JOIN t_politique_demande p
  WHERE l.code=$7 AND l.ouverte
`;

function respond(response, status, body) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > 16_384) return null;
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return null;
  }
}

const server = createServer({ requestTimeout: 8000 }, async (request, response) => {
  try {
    const path = request.url;
    if (request.method === "GET" && path === "/health") {
      const policy = await pool.query("SELECT 1 FROM t_politique_demande WHERE singleton");
      return respond(response, policy.rowCount === 1 ? 200 : 503, { ok: policy.rowCount === 1 });
    }

    const header = Buffer.from(request.headers.authorization ?? "");
    if (header.length !== authorization.length || !timingSafeEqual(header, authorization)) {
      return respond(response, 401, { error: "Accès refusé." });
    }

    const match = /^\/content\/([a-z]{2})$/.exec(path);
    if (request.method === "GET" && match) {
      const content = await readContent(pool, match[1]);
      return content ? respond(response, 200, content) : respond(response, 404, { error: "Langue indisponible." });
    }

    if (request.method === "POST" && path === "/requests") {
      const data = await readJson(request);
      if (!data || !FORM_KINDS.includes(data.kind)
        || !["name", "structure", "email", "message", "locale", "page"].every((key) => typeof data[key] === "string")
        || data.consent !== true || data.page.length > 200 || !/^[a-z]{2}$/.test(data.locale)
        || Object.keys(validate(data)).length > 0) {
        return respond(response, 400, { error: "Demande invalide." });
      }
      const result = await pool.query(writeRequest, [
        requestTypes[data.kind], data.name, data.structure, data.email, data.message, data.page, data.locale,
      ]);
      return result.rowCount === 1 ? respond(response, 201, { ok: true }) : respond(response, 409, { error: "Demande indisponible." });
    }

    return respond(response, 404, { error: "Route inconnue." });
  } catch (error) {
    console.error("Erreur du backend vitrine", error.code ?? error.name);
    if (!response.headersSent) respond(response, 503, { error: "Service indisponible." });
  }
});

server.listen(port, "127.0.0.1", () => console.info(`Backend vitrine sur http://127.0.0.1:${port}`));
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => server.close(() => void pool.end()));
}
