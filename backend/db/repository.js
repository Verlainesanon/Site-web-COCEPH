// Depot generique : une entite = un descripteur, pas deux implementations copiees.
// Chaque depot expose list/get/create/update/remove et fonctionne sur Supabase (prod)
// comme sur SQLite (dev local).

const { getDB } = require('./database');

function now() {
  return new Date().toISOString();
}

/**
 * @param {object} spec
 *  table            nom de la table SQLite
 *  supabaseTable    nom de la table Supabase (defaut: table)
 *  columns          colonnes acceptees en ecriture
 *  defaults         valeurs par defaut a la creation
 *  orderBy          { column, dir } tri par defaut
 *  publicFilter     { column, value } filtre applique aux lectures publiques
 *  timestamps       ajoute created_at / updated_at
 *  imageFields      champs contenant une data URL a televerser
 *  auditName        prefixe des evenements d'audit (defaut: table)
 */
function createRepository(spec, deps) {
  const {
    table,
    supabaseTable = table,
    columns,
    defaults = {},
    orderBy = { column: 'id', dir: 'desc' },
    publicFilter = null,
    timestamps = true,
    imageFields = [],
    auditName = table
  } = spec;

  const { hasSupabase, supabaseFetch, uploadDataUrl, audit } = deps;

  function pick(data) {
    const out = {};
    columns.forEach((col) => {
      if (data[col] !== undefined) out[col] = data[col];
    });
    return out;
  }

  async function uploadImages(payload) {
    for (const field of imageFields) {
      if (payload[field]) payload[field] = await uploadDataUrl(payload[field], table);
    }
    return payload;
  }

  async function list({ admin = false, limit, offset = 0 } = {}) {
    if (hasSupabase) {
      const params = { select: '*', order: `${orderBy.column}.${orderBy.dir}` };
      if (!admin && publicFilter) params[publicFilter.column] = `eq.${publicFilter.value}`;
      if (limit) params.limit = limit;
      if (offset) params.offset = offset;
      return supabaseFetch(supabaseTable, { params });
    }

    const where = !admin && publicFilter ? `WHERE ${publicFilter.column} = @filterValue` : '';
    const sql = `SELECT * FROM ${table} ${where} ORDER BY ${orderBy.column} ${orderBy.dir.toUpperCase()}`
      + (limit ? ` LIMIT ${Number(limit)} OFFSET ${Number(offset)}` : '');
    return getDB().prepare(sql).all(publicFilter && !admin ? { filterValue: publicFilter.value } : {});
  }

  async function get(id) {
    if (hasSupabase) {
      const rows = await supabaseFetch(supabaseTable, { params: { select: '*', id: `eq.${id}`, limit: 1 } });
      return rows[0] || null;
    }
    return getDB().prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id) || null;
  }

  async function create(data, actor) {
    const payload = await uploadImages({ ...defaults, ...pick(data) });
    if (timestamps) {
      payload.created_at = now();
      if (columns.includes('updated_at')) payload.updated_at = now();
    }

    let created;
    if (hasSupabase) {
      created = (await supabaseFetch(supabaseTable, { method: 'POST', prefer: 'return=representation', body: payload }))[0];
    } else {
      const keys = Object.keys(payload);
      const info = getDB()
        .prepare(`INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map((k) => '@' + k).join(', ')})`)
        .run(payload);
      created = { ...payload, id: info.lastInsertRowid };
    }
    await audit(actor, `${auditName}.create`, supabaseTable, created.id);
    return created;
  }

  async function update(id, data, actor) {
    const payload = await uploadImages(pick(data));
    if (!Object.keys(payload).length) throw new Error('Aucun champ modifiable fourni.');
    if (timestamps && columns.includes('updated_at')) payload.updated_at = now();

    let updated;
    if (hasSupabase) {
      updated = (await supabaseFetch(supabaseTable, {
        method: 'PATCH',
        params: { id: `eq.${id}` },
        prefer: 'return=representation',
        body: payload
      }))[0];
    } else {
      const setSql = Object.keys(payload).map((k) => `${k} = @${k}`).join(', ');
      getDB().prepare(`UPDATE ${table} SET ${setSql} WHERE id = @id`).run({ ...payload, id });
      updated = await get(id);
    }
    if (!updated) throw new Error('Element introuvable.');
    await audit(actor, `${auditName}.update`, supabaseTable, id);
    return updated;
  }

  async function remove(id, actor) {
    if (hasSupabase) {
      await supabaseFetch(supabaseTable, { method: 'DELETE', params: { id: `eq.${id}` } });
    } else {
      getDB().prepare(`DELETE FROM ${table} WHERE id = ?`).run(id);
    }
    await audit(actor, `${auditName}.delete`, supabaseTable, id);
  }

  async function count({ admin = true } = {}) {
    if (hasSupabase) {
      const params = { select: 'id' };
      if (!admin && publicFilter) params[publicFilter.column] = `eq.${publicFilter.value}`;
      return (await supabaseFetch(supabaseTable, { params })).length;
    }
    const where = !admin && publicFilter ? `WHERE ${publicFilter.column} = '${publicFilter.value}'` : '';
    return getDB().prepare(`SELECT COUNT(*) as count FROM ${table} ${where}`).get().count;
  }

  return { table, list, get, create, update, remove, count };
}

// Descripteurs des entites gerees generiquement.
const ENTITY_SPECS = {
  team: {
    table: 'team_members',
    columns: ['name', 'role_fr', 'role_en', 'role_ht', 'bio_fr', 'bio_en', 'bio_ht', 'photo_url', 'linkedin_url', 'status', 'sort_order'],
    defaults: { status: 'draft', sort_order: 0 },
    orderBy: { column: 'sort_order', dir: 'asc' },
    publicFilter: { column: 'status', value: 'published' },
    imageFields: ['photo_url'],
    auditName: 'team_member'
  },
  testimonials: {
    table: 'testimonials',
    columns: ['author_name', 'author_context_fr', 'author_context_en', 'author_context_ht', 'quote_fr', 'quote_en', 'quote_ht', 'image_url', 'status', 'source_note', 'sort_order'],
    defaults: { status: 'draft', sort_order: 0 },
    orderBy: { column: 'sort_order', dir: 'asc' },
    publicFilter: { column: 'status', value: 'published' },
    imageFields: ['image_url'],
    auditName: 'testimonial'
  },
  partners: {
    table: 'partners',
    columns: ['name', 'logo_url', 'website_url', 'status', 'source_note', 'sort_order'],
    defaults: { status: 'draft', sort_order: 0 },
    orderBy: { column: 'sort_order', dir: 'asc' },
    publicFilter: { column: 'status', value: 'published' },
    imageFields: ['logo_url'],
    auditName: 'partner'
  },
  impact: {
    table: 'impact_stats',
    columns: ['key', 'label_fr', 'label_en', 'label_ht', 'value', 'suffix', 'source_note', 'status', 'sort_order', 'updated_at'],
    defaults: { status: 'draft', sort_order: 0, value: 0 },
    orderBy: { column: 'sort_order', dir: 'asc' },
    publicFilter: { column: 'status', value: 'published' },
    timestamps: false,
    auditName: 'impact_stat'
  },
  reports: {
    table: 'reports',
    columns: ['title_fr', 'title_en', 'title_ht', 'report_type', 'file_url', 'year', 'status', 'source_note'],
    defaults: { status: 'draft' },
    orderBy: { column: 'year', dir: 'desc' },
    publicFilter: { column: 'status', value: 'published' },
    imageFields: ['file_url'],
    auditName: 'report'
  },
  volunteers: {
    table: 'volunteers',
    columns: ['name', 'email', 'phone', 'skills', 'availability', 'message', 'type', 'status'],
    defaults: { status: 'new' },
    orderBy: { column: 'created_at', dir: 'desc' },
    auditName: 'volunteer'
  },
  subscribers: {
    table: 'newsletter_subscribers',
    columns: ['email', 'name', 'lang', 'status'],
    defaults: { status: 'subscribed' },
    orderBy: { column: 'created_at', dir: 'desc' },
    auditName: 'subscriber'
  },
  media: {
    table: 'media_assets',
    columns: ['title', 'url', 'mime_type', 'size_bytes', 'alt_text', 'folder', 'uploaded_by'],
    orderBy: { column: 'created_at', dir: 'desc' },
    auditName: 'media'
  },
  social_links: {
    table: 'social_links',
    columns: ['name', 'url', 'icon', 'status', 'sort_order'],
    defaults: { status: 'draft', sort_order: 0, icon: 'globe' },
    orderBy: { column: 'sort_order', dir: 'asc' },
    publicFilter: { column: 'status', value: 'published' },
    auditName: 'social_link'
  }
};

module.exports = { createRepository, ENTITY_SPECS };
