const contentSql = `
  SELECT
    (SELECT jsonb_agg(jsonb_build_object('path', m.chemin, 'value', c.valeur))
     FROM t_message_vitrine m LEFT JOIN t_contenu c ON c.texte_id=m.texte_id AND c.langue_id=l.id) AS messages,
    (SELECT jsonb_agg(p ORDER BY p.cle) FROM v_page p WHERE p.langue=l.code) AS pages,
    (SELECT jsonb_agg(o ORDER BY o.ordre) FROM v_vitrine_offre o WHERE o.langue=l.code) AS offers,
    (SELECT jsonb_agg(f ORDER BY f.ordre) FROM v_offre_fonctionnalite f WHERE f.langue=l.code) AS features,
    (SELECT jsonb_agg(t ORDER BY t.ligne_ordre,t.offre_ordre) FROM v_vitrine_tableau t
     WHERE t.langue=l.code AND t.bloc_id = (
       SELECT b.id FROM t_bloc b JOIN t_page p ON p.id=b.page_id
       WHERE p.type_page_code='pricing' AND b.type_bloc_code='tableau_offres' AND b.statut_code='publie'
       ORDER BY b.ordre LIMIT 1
     )) AS comparison,
    (SELECT jsonb_object_agg(c.cle, concat(c.prefixe,c.valeur,c.suffixe)) FROM t_chiffre c) AS facts,
    (SELECT jsonb_agg(c ORDER BY c.emplacement,c.ordre) FROM v_coordonnee c) AS contacts,
    (SELECT jsonb_agg(m ORDER BY m.emplacement,m.ordre) FROM v_menu m WHERE m.langue=l.code) AS menu,
    (SELECT jsonb_object_agg(m.nom, jsonb_build_object('src', m.fichier, 'width', m.largeur, 'height', m.hauteur,
        'alt', CASE WHEN m.decoratif THEN '' ELSE c.valeur END))
     FROM t_media m LEFT JOIN t_contenu c ON c.texte_id=m.alt_id AND c.langue_id=l.id
     WHERE m.type_media_code='image' AND m.largeur IS NOT NULL
       AND m.fichier ~ '^/images/[a-zA-Z0-9_/-]+[.][a-zA-Z0-9]+$') AS photos,
    (SELECT jsonb_agg(jsonb_build_object('locale', code,'label', nom,'open', ouverte) ORDER BY ordre) FROM t_langue) AS languages
  FROM t_langue l
  WHERE l.code=$1 AND l.ouverte
`;

function setMessage(messages, path, value) {
  let parent = messages;
  for (const [index, key] of path.entries()) {
    if (["__proto__", "constructor", "prototype"].includes(key)) throw new Error("Clé éditoriale invalide.");
    if (index === path.length - 1) {
      parent[key] = value;
    } else {
      parent[key] ??= /^\d+$/.test(path[index + 1]) ? [] : {};
      parent = parent[key];
    }
  }
}

function cellValue(cell) {
  switch (cell.type) {
    case "oui": return "yes";
    case "non": return "no";
    case "oui_texte": return `yes:${cell.texte ?? ""}`;
    case "texte": return cell.texte ?? "";
    default: return "empty";
  }
}

export async function readContent(pool, locale) {
  const { rows: [data] } = await pool.query(contentSql, [locale]);
  if (!data) return null;
  if (!data.messages?.length || !data.facts) throw new Error("Contenu éditorial non initialisé.");

  const messages = {};
  const offers = data.offers ?? [];
  const prices = new Map(offers.map((offer) => [offer.cle, offer.prix_affiche]));
  for (const { path, value } of data.messages) {
    const resolved = typeof value === "string"
      ? value.replace(/\{prix:([a-z0-9_]+)\}/g, (_, key) => prices.get(key) ?? "—")
      : value;
    setMessage(messages, path, resolved);
  }

  messages.home.stats[0].value = data.facts.matchs_analyses;
  messages.home.stats[1].value = data.facts.indicateurs;
  messages.references.stats[0].value = data.facts.matchs_pfl_chan;
  messages.references.stats[1].value = data.facts.indicateurs;

  const features = new Map();
  for (const item of data.features ?? []) {
    if (!features.has(item.offre_id)) features.set(item.offre_id, []);
    features.get(item.offre_id).push(item.texte);
  }
  messages.pricing.plans = offers.map((offer) => ({
    tag: offer.nom, price: offer.prix_affiche, unit: offer.unite ?? "", offer: offer.type_offre,
    features: features.get(offer.id) ?? [],
  }));
  messages.pricing.tableHeads = offers.map((offer) => offer.nom);
  const rows = new Map();
  for (const cell of data.comparison ?? []) {
    if (!rows.has(cell.ligne_id)) rows.set(cell.ligne_id, { label: cell.libelle, cells: [] });
    rows.get(cell.ligne_id).cells.push(cellValue(cell));
  }
  messages.pricing.rows = Array.from(rows.values());

  const pages = (data.pages ?? []).map(({ cle, slug, indexable, seo_titre, seo_description }) => ({
    key: cle, slug, indexable, title: seo_titre, description: seo_description,
  }));
  const menu = (data.menu ?? []).map(({ id, emplacement, libelle, page_slug, lien_externe }) => ({
    id, placement: emplacement, label: libelle,
    href: page_slug ? `/${locale}${page_slug === "/" ? "" : page_slug}` : publicLink(lien_externe),
  })).filter(({ href, label }) => href && label);
  const contacts = (data.contacts ?? []).map((contact) => ({ ...contact, lien: publicLink(contact.lien) }));
  return { messages, pages, contacts, menu, photos: data.photos ?? {}, languages: data.languages ?? [] };
}

function publicLink(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["https:", "http:", "mailto:"].includes(url.protocol) ? value : null;
  } catch {
    return null;
  }
}
