const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { getDB } = require('./database');

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const SUPABASE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'site-media';

const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);

function now() {
  return new Date().toISOString();
}

function clampLimit(value, fallback = 20, max = 100) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

function clampOffset(value) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function slugify(input) {
  const value = String(input || 'cocpeh')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return value || `cocpeh-${Date.now()}`;
}

function excerptFrom(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return clean.length > 180 ? `${clean.slice(0, 177)}...` : clean;
}

function publicStatusFilter(admin = false) {
  return admin ? '' : " AND COALESCE(status, 'published') = 'published'";
}

function publicationStatusFilter(admin = false) {
  return admin ? '' : " AND COALESCE(publication_status, 'published') = 'published'";
}

function normalizeNews(row) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug || slugify(row.title || row.title_fr || row.id),
    title: row.title || row.title_fr || '',
    title_en: row.title_en || '',
    title_ht: row.title_ht || '',
    content: row.content || row.content_fr || '',
    content_en: row.content_en || '',
    content_ht: row.content_ht || '',
    excerpt: row.excerpt || excerptFrom(row.content || row.content_fr),
    excerpt_en: row.excerpt_en || excerptFrom(row.content_en),
    excerpt_ht: row.excerpt_ht || excerptFrom(row.content_ht),
    category: row.category || 'General',
    image: row.image_url || row.image || '',
    image_url: row.image_url || row.image || '',
    author: row.author || '',
    status: row.status || 'published',
    date: row.date || row.published_at || row.created_at || now(),
    published_at: row.published_at || row.date || row.created_at || now(),
    source_note: row.source_note || '',
    seo_title: row.seo_title || '',
    seo_description: row.seo_description || ''
  };
}

// Coordonnees reelles des chefs-lieux des 10 departements d'Haiti. Sert de
// position par defaut quand un projet n'a pas de lat/lng precis : l'admin
// choisit juste un departement (une "zone") et le point se place tout seul.
const DEPARTMENT_COORDS = {
  'Ouest': { lat: 18.5392, lng: -72.3364 },
  'Nord': { lat: 19.7592, lng: -72.2014 },
  'Nord-Est': { lat: 19.6667, lng: -71.8333 },
  'Nord-Ouest': { lat: 19.9333, lng: -72.8333 },
  'Artibonite': { lat: 19.4500, lng: -72.6833 },
  'Centre': { lat: 19.1500, lng: -72.0167 },
  'Sud': { lat: 18.2000, lng: -73.7500 },
  'Sud-Est': { lat: 18.2333, lng: -72.5333 },
  'Nippes': { lat: 18.4500, lng: -73.0833 },
  'Grand-Anse': { lat: 18.6500, lng: -74.1167 }
};

function coordsForDepartment(department) {
  return DEPARTMENT_COORDS[department] || null;
}

// Liste complete des 10 departements + 140 communes reelles d'Haiti
// (voir tools/build-haiti-zones.js), chargee une fois pour resoudre une
// commune tapee en admin vers son departement et sa position exacte.
let ZONE_LOOKUP = null;
function loadZoneLookup() {
  if (ZONE_LOOKUP) return ZONE_LOOKUP;
  ZONE_LOOKUP = new Map();
  try {
    const zones = require('../../public/data/haiti-zones.json');
    zones.forEach((z) => ZONE_LOOKUP.set(z.name.trim().toLowerCase(), z));
  } catch (err) {
    console.warn('Liste des zones d\'Haiti indisponible :', err.message);
  }
  return ZONE_LOOKUP;
}

function coordsForCity(city) {
  if (!city) return null;
  return loadZoneLookup().get(String(city).trim().toLowerCase()) || null;
}

function normalizeProject(row, images = []) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title || row.title_fr || '',
    title_en: row.title_en || '',
    title_ht: row.title_ht || '',
    description: row.description || row.description_fr || '',
    description_en: row.description_en || '',
    description_ht: row.description_ht || '',
    status: row.status || 'active',
    publication_status: row.publication_status || row.status_publication || 'published',
    date: row.date || row.published_at || row.created_at || now(),
    published_at: row.published_at || row.date || row.created_at || now(),
    department: row.department || row.region || '',
    city: row.city || '',
    theme: row.theme || 'General',
    year: row.year || (row.published_at ? new Date(row.published_at).getFullYear() : null),
    lat: Number(row.lat || 0),
    lng: Number(row.lng || 0),
    image: row.image_url || row.image || '',
    image_url: row.image_url || row.image || '',
    images,
    results: row.results || '',
    budget: row.budget || null,
    source_note: row.source_note || ''
  };
}

function normalizeContent(row) {
  return {
    id: row.id,
    key: row.key,
    page: row.page || 'global',
    content_fr: row.content_fr || '',
    content_en: row.content_en || '',
    content_ht: row.content_ht || '',
    image_data: row.image_url || row.image_data || '',
    image_url: row.image_url || row.image_data || '',
    status: row.status || 'published',
    source_note: row.source_note || ''
  };
}

function normalizeBlock(row) {
  const base = normalizeContent(row);
  return {
    ...base,
    zone: row.zone || '',
    sort_order: Number(row.sort_order || 0),
    block_type: row.block_type || 'texte',
    niveau: row.niveau || ''
  };
}

function isDuplicateError(error) {
  return String(error && error.message || error).toLowerCase().includes('unique');
}

function getSupabaseHeaders(extra = {}) {
  return {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    ...extra
  };
}

function supabaseUrl(table, params = {}) {
  const url = new URL(`${SUPABASE_URL}/rest/v1/${table}`);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value);
  });
  return url;
}

async function supabaseFetch(table, options = {}) {
  const { method = 'GET', params = {}, body, prefer } = options;
  const headers = getSupabaseHeaders({
    Accept: 'application/json',
    ...(body ? { 'Content-Type': 'application/json' } : {}),
    ...(prefer ? { Prefer: prefer } : {})
  });
  const res = await fetch(supabaseUrl(table, params), {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const message = data && (data.message || data.error) ? (data.message || data.error) : text;
    throw new Error(`Supabase ${method} ${table} failed: ${message}`);
  }
  return data;
}

async function uploadDataUrl(dataUrl, prefix = 'uploads') {
  if (!dataUrl || !String(dataUrl).startsWith('data:')) return dataUrl || '';
  if (!hasSupabase) return dataUrl;

  const match = String(dataUrl).match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return dataUrl;

  const mime = match[1];
  const ext = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'application/pdf': 'pdf'
  }[mime] || 'bin';
  const objectPath = `${prefix}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  const bytes = Buffer.from(match[2], 'base64');
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${SUPABASE_BUCKET}/${objectPath}`, {
    method: 'POST',
    headers: getSupabaseHeaders({
      'Content-Type': mime,
      'x-upsert': 'true'
    }),
    body: bytes
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase storage upload failed: ${text}`);
  }
  return `${SUPABASE_URL}/storage/v1/object/public/${SUPABASE_BUCKET}/${objectPath}`;
}

async function audit(actor, action, entityType, entityId, details = {}) {
  const payload = {
    actor_id: actor && actor.id,
    actor_username: actor && actor.username,
    action,
    entity_type: entityType,
    entity_id: entityId == null ? null : String(entityId),
    details: JSON.stringify(details),
    created_at: now()
  };

  if (hasSupabase) {
    try {
      await supabaseFetch('audit_logs', { method: 'POST', body: { ...payload, details } });
    } catch (err) {
      console.warn(err.message);
    }
    return;
  }

  getDB().prepare(`
    INSERT INTO audit_logs (actor_id, actor_username, action, entity_type, entity_id, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(payload.actor_id || null, payload.actor_username || '', action, entityType || '', payload.entity_id, payload.details, payload.created_at);
}

async function getSettings() {
  if (hasSupabase) {
    const rows = await supabaseFetch('settings', { params: { select: 'key,value' } });
    return rows.reduce((acc, row) => ({ ...acc, [row.key]: row.value }), {});
  }
  const rows = getDB().prepare('SELECT key, value FROM settings').all();
  return rows.reduce((acc, row) => ({ ...acc, [row.key]: row.value }), {});
}

async function upsertSettings(settings, actor) {
  const list = Array.isArray(settings) ? settings : Object.entries(settings || {}).map(([key, value]) => ({ key, value }));
  if (hasSupabase) {
    await supabaseFetch('settings', {
      method: 'POST',
      params: { on_conflict: 'key' },
      prefer: 'resolution=merge-duplicates,return=representation',
      body: list.map((s) => ({ key: s.key, value: String(s.value) }))
    });
  } else {
    const db = getDB();
    const stmt = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
    const tx = db.transaction((items) => items.forEach((s) => stmt.run(s.key, String(s.value))));
    tx(list);
  }
  await audit(actor, 'settings.upsert', 'settings', 'bulk', { keys: list.map((s) => s.key) });
}

async function listContent(admin = false) {
  if (hasSupabase) {
    const params = { select: '*', order: 'page.asc,key.asc' };
    if (!admin) params.status = 'eq.published';
    return (await supabaseFetch('content_blocks', { params })).map(normalizeContent);
  }
  const rows = getDB().prepare(`SELECT * FROM site_content WHERE 1=1${publicStatusFilter(admin)} ORDER BY page, key`).all();
  return rows.map(normalizeContent);
}

async function upsertContent(data, actor) {
  const imageUrl = await uploadDataUrl(data.image_data || data.image_url || '', 'content');
  const payload = {
    key: String(data.key || '').trim(),
    page: data.page || 'global',
    content_fr: data.content_fr || '',
    content_en: data.content_en || '',
    content_ht: data.content_ht || '',
    image_url: imageUrl,
    status: data.status || 'published',
    source_note: data.source_note || '',
    zone: data.zone || '',
    sort_order: data.sort_order !== undefined ? Number(data.sort_order) : 0,
    block_type: data.block_type || 'texte',
    niveau: data.niveau || '',
    updated_at: now()
  };
  if (!payload.key) throw new Error('Content key is required.');

  if (hasSupabase) {
    await supabaseFetch('content_blocks', {
      method: 'POST',
      params: { on_conflict: 'key' },
      prefer: 'resolution=merge-duplicates,return=representation',
      body: payload
    });
  } else {
    getDB().prepare(`
      INSERT INTO site_content (key, page, content_fr, content_en, content_ht, image_data, image_url, status, source_note, zone, sort_order, block_type, niveau, updated_at)
      VALUES (@key, @page, @content_fr, @content_en, @content_ht, @image_url, @image_url, @status, @source_note, @zone, @sort_order, @block_type, @niveau, @updated_at)
      ON CONFLICT(key) DO UPDATE SET
        page = excluded.page,
        content_fr = excluded.content_fr,
        content_en = excluded.content_en,
        content_ht = excluded.content_ht,
        image_data = excluded.image_data,
        image_url = excluded.image_url,
        status = excluded.status,
        source_note = excluded.source_note,
        zone = excluded.zone,
        sort_order = excluded.sort_order,
        block_type = excluded.block_type,
        niveau = excluded.niveau,
        updated_at = excluded.updated_at
    `).run(payload);
  }
  await audit(actor, 'content.upsert', 'content_blocks', payload.key, { page: payload.page });
  return { success: true };
}

async function deleteContent(key, actor) {
  if (hasSupabase) {
    await supabaseFetch('content_blocks', { method: 'DELETE', params: { key: `eq.${key}` } });
  } else {
    getDB().prepare('DELETE FROM site_content WHERE key = ?').run(key);
  }
  await audit(actor, 'content.delete', 'content_blocks', key);
}

async function listContentByZone(zone, { admin = false } = {}) {
  if (hasSupabase) {
    const params = { select: '*', zone: `eq.${zone}`, order: 'sort_order.asc' };
    if (!admin) params.status = 'eq.published';
    return (await supabaseFetch('content_blocks', { params })).map(normalizeBlock);
  }
  const rows = getDB().prepare(`SELECT * FROM site_content WHERE zone = ?${publicStatusFilter(admin)} ORDER BY sort_order ASC, id ASC`).all(zone);
  return rows.map(normalizeBlock);
}

async function listZonesGrouped() {
  const rows = hasSupabase
    ? await supabaseFetch('content_blocks', { params: { select: '*', order: 'zone.asc,sort_order.asc' } })
    : getDB().prepare("SELECT * FROM site_content WHERE zone IS NOT NULL AND zone != '' ORDER BY zone ASC, sort_order ASC, id ASC").all();
  const groupes = {};
  rows.filter((r) => r.zone).forEach((r) => {
    const bloc = normalizeBlock(r);
    groupes[bloc.zone] = groupes[bloc.zone] || [];
    groupes[bloc.zone].push(bloc);
  });
  return groupes;
}

async function reorderContentZone(zone, orderedKeys, actor) {
  if (hasSupabase) {
    await Promise.all(orderedKeys.map((key, index) =>
      supabaseFetch('content_blocks', { method: 'PATCH', params: { key: `eq.${key}`, zone: `eq.${zone}` }, body: { sort_order: index } })
    ));
  } else {
    const stmt = getDB().prepare('UPDATE site_content SET sort_order = ? WHERE key = ? AND zone = ?');
    const tx = getDB().transaction((keys) => keys.forEach((key, index) => stmt.run(index, key, zone)));
    tx(orderedKeys);
  }
  await audit(actor, 'content.reorder', 'site_content', zone, { orderedKeys });
}

async function listNews(options = {}) {
  const limit = clampLimit(options.limit, 10);
  const offset = clampOffset(options.offset);
  if (hasSupabase) {
    const params = {
      select: '*',
      order: 'published_at.desc.nullslast,created_at.desc',
      limit,
      offset
    };
    if (options.category) params.category = `eq.${options.category}`;
    if (!options.admin) params.status = 'eq.published';
    const rows = await supabaseFetch('news_articles', { params });
    const countParams = { select: 'id' };
    if (options.category) countParams.category = `eq.${options.category}`;
    if (!options.admin) countParams.status = 'eq.published';
    const all = await supabaseFetch('news_articles', { params: countParams });
    const categories = [...new Set(all.map((row) => row.category).filter(Boolean))];
    return { articles: rows.map(normalizeNews), total: all.length, categories };
  }

  const where = [];
  const params = {};
  if (options.category) {
    where.push('category = @category');
    params.category = options.category;
  }
  if (!options.admin) where.push("COALESCE(status, 'published') = 'published'");
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const articles = getDB().prepare(`
    SELECT * FROM news ${whereSql}
    ORDER BY COALESCE(published_at, date, created_at) DESC, id DESC
    LIMIT @limit OFFSET @offset
  `).all({ ...params, limit, offset }).map(normalizeNews);
  const total = getDB().prepare(`SELECT COUNT(*) as count FROM news ${whereSql}`).get(params).count;
  const categories = getDB().prepare('SELECT DISTINCT category FROM news WHERE category IS NOT NULL').all().map((row) => row.category);
  return { articles, total, categories };
}

async function getNewsBySlug(slug) {
  if (hasSupabase) {
    const rows = await supabaseFetch('news_articles', { params: { select: '*', slug: `eq.${slug}`, status: 'eq.published', limit: 1 } });
    return normalizeNews(rows[0]);
  }
  const row = getDB().prepare("SELECT * FROM news WHERE slug = ? AND COALESCE(status, 'published') = 'published'").get(slug);
  return normalizeNews(row);
}

async function createNews(data, actor) {
  const imageUrl = await uploadDataUrl(data.image || data.image_url || '', 'news');
  const publishedAt = data.published_at || data.date || now();
  const slug = data.slug || slugify(data.title);
  const payload = {
    slug,
    title: data.title || '',
    title_en: data.title_en || '',
    title_ht: data.title_ht || '',
    content: data.content || '',
    content_en: data.content_en || '',
    content_ht: data.content_ht || '',
    category: data.category || 'General',
    excerpt: data.excerpt || excerptFrom(data.content),
    excerpt_en: data.excerpt_en || excerptFrom(data.content_en),
    excerpt_ht: data.excerpt_ht || excerptFrom(data.content_ht),
    image_url: imageUrl,
    author: data.author || (actor && actor.username) || '',
    status: data.status || 'published',
    date: publishedAt,
    published_at: publishedAt,
    source_note: data.source_note || '',
    seo_title: data.seo_title || '',
    seo_description: data.seo_description || '',
    created_at: now(),
    updated_at: now()
  };
  if (!payload.title || !payload.content) throw new Error('Title and content are required.');

  let created;
  if (hasSupabase) {
    const row = {
      slug: payload.slug,
      title_fr: payload.title,
      title_en: payload.title_en,
      title_ht: payload.title_ht,
      content_fr: payload.content,
      content_en: payload.content_en,
      content_ht: payload.content_ht,
      category: payload.category,
      excerpt_fr: payload.excerpt,
      excerpt_en: payload.excerpt_en,
      excerpt_ht: payload.excerpt_ht,
      image_url: payload.image_url,
      author: payload.author,
      status: payload.status,
      published_at: payload.published_at,
      source_note: payload.source_note,
      seo_title: payload.seo_title,
      seo_description: payload.seo_description
    };
    created = (await supabaseFetch('news_articles', { method: 'POST', prefer: 'return=representation', body: row }))[0];
  } else {
    const info = getDB().prepare(`
      INSERT INTO news (slug, title, title_en, title_ht, content, content_en, content_ht, category, excerpt, excerpt_en, excerpt_ht, image, image_url, author, status, date, published_at, source_note, seo_title, seo_description, created_at, updated_at)
      VALUES (@slug, @title, @title_en, @title_ht, @content, @content_en, @content_ht, @category, @excerpt, @excerpt_en, @excerpt_ht, @image_url, @image_url, @author, @status, @date, @published_at, @source_note, @seo_title, @seo_description, @created_at, @updated_at)
    `).run(payload);
    created = { ...payload, id: info.lastInsertRowid };
  }
  await audit(actor, 'news.create', 'news_articles', created.id, { slug });
  return normalizeNews(created);
}

async function deleteNews(id, actor) {
  if (hasSupabase) {
    await supabaseFetch('news_articles', { method: 'DELETE', params: { id: `eq.${id}` } });
  } else {
    getDB().prepare('DELETE FROM news WHERE id = ?').run(id);
  }
  await audit(actor, 'news.delete', 'news_articles', id);
}

async function listProjects(options = {}) {
  const limit = clampLimit(options.limit, 20);
  const offset = clampOffset(options.offset);
  if (hasSupabase) {
    const params = {
      select: '*',
      order: 'published_at.desc.nullslast,created_at.desc',
      limit,
      offset
    };
    if (options.region) params.department = `eq.${options.region}`;
    if (options.theme) params.theme = `eq.${options.theme}`;
    if (options.year) params.year = `eq.${options.year}`;
    if (options.status) params.status = `eq.${options.status}`;
    if (!options.admin) params.publication_status = 'eq.published';
    const rows = await supabaseFetch('projects', { params });
    const ids = rows.map((row) => row.id);
    let imageRows = [];
    if (ids.length) {
      imageRows = await supabaseFetch('project_images', { params: { select: '*', project_id: `in.(${ids.join(',')})`, order: 'sort_order.asc' } });
    }
    const imageMap = imageRows.reduce((acc, row) => {
      acc[row.project_id] = acc[row.project_id] || [];
      acc[row.project_id].push(row.image_url || row.image_data);
      return acc;
    }, {});
    const totalRows = await supabaseFetch('projects', { params: { select: 'id', ...(options.admin ? {} : { publication_status: 'eq.published' }) } });
    return {
      projects: rows.map((row) => normalizeProject(row, imageMap[row.id] || [])),
      total: totalRows.length,
      regions: [...new Set(rows.map((row) => row.department).filter(Boolean))],
      themes: [...new Set(rows.map((row) => row.theme).filter(Boolean))]
    };
  }

  const where = [];
  const params = {};
  if (options.region) { where.push('department = @region'); params.region = options.region; }
  if (options.theme) { where.push('theme = @theme'); params.theme = options.theme; }
  if (options.year) { where.push('year = @year'); params.year = Number.parseInt(options.year, 10); }
  if (options.status) { where.push('status = @status'); params.status = options.status; }
  if (!options.admin) where.push("COALESCE(publication_status, 'published') = 'published'");
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = getDB().prepare(`
    SELECT * FROM projects ${whereSql}
    ORDER BY COALESCE(published_at, date, created_at) DESC, id DESC
    LIMIT @limit OFFSET @offset
  `).all({ ...params, limit, offset });
  const projects = rows.map((row) => {
    const images = getDB().prepare('SELECT COALESCE(image_url, image_data) as image FROM project_images WHERE project_id = ? ORDER BY sort_order ASC, id ASC')
      .all(row.id).map((img) => img.image).filter(Boolean);
    return normalizeProject(row, images);
  });
  const total = getDB().prepare(`SELECT COUNT(*) as count FROM projects ${whereSql}`).get(params).count;
  const regions = getDB().prepare("SELECT DISTINCT department FROM projects WHERE department IS NOT NULL AND department != ''").all().map((row) => row.department);
  const themes = getDB().prepare("SELECT DISTINCT theme FROM projects WHERE theme IS NOT NULL AND theme != ''").all().map((row) => row.theme);
  return { projects, total, regions, themes };
}

async function getProject(id) {
  if (hasSupabase) {
    const rows = await supabaseFetch('projects', { params: { select: '*', id: `eq.${id}`, limit: 1 } });
    if (!rows[0]) return null;
    const imageRows = await supabaseFetch('project_images', { params: { select: '*', project_id: `eq.${id}`, order: 'sort_order.asc' } });
    return normalizeProject(rows[0], imageRows.map((row) => row.image_url || row.image_data).filter(Boolean));
  }
  const row = getDB().prepare('SELECT * FROM projects WHERE id = ?').get(id);
  if (!row) return null;
  const images = getDB().prepare('SELECT COALESCE(image_url, image_data) as image FROM project_images WHERE project_id = ? ORDER BY sort_order ASC, id ASC')
    .all(id).map((img) => img.image).filter(Boolean);
  return normalizeProject(row, images);
}

async function createProject(data, actor) {
  const uploadedImages = [];
  for (const image of data.images || []) uploadedImages.push(await uploadDataUrl(image, 'projects'));
  const primaryImage = uploadedImages[0] || await uploadDataUrl(data.image || data.image_url || '', 'projects');
  const publishedAt = data.published_at || data.date || now();
  // Pas de lat/lng fourni : place le point sur la commune tapee, sinon sur le
  // chef-lieu du departement choisi.
  const autoZone = (!data.lat && !data.lng) ? coordsForCity(data.city) : null;
  const autoCoords = autoZone || ((!data.lat && !data.lng) ? coordsForDepartment(data.department) : null);
  if (autoZone && !data.department) data.department = autoZone.department;
  const payload = {
    title: data.title || '',
    title_en: data.title_en || '',
    title_ht: data.title_ht || '',
    description: data.description || '',
    description_en: data.description_en || '',
    description_ht: data.description_ht || '',
    status: data.status || 'active',
    publication_status: data.publication_status || 'published',
    date: publishedAt,
    published_at: publishedAt,
    department: data.department || '',
    city: data.city || '',
    theme: data.theme || 'General',
    year: data.year ? Number.parseInt(data.year, 10) : new Date(publishedAt).getFullYear(),
    lat: Number(data.lat || autoCoords?.lat || 0),
    lng: Number(data.lng || autoCoords?.lng || 0),
    image_url: primaryImage,
    results: data.results || '',
    budget: data.budget ? Number(data.budget) : null,
    source_note: data.source_note || '',
    created_at: now(),
    updated_at: now()
  };
  if (!payload.title || !payload.description) throw new Error('Title and description are required.');

  let projectId;
  if (hasSupabase) {
    const row = {
      title_fr: payload.title,
      title_en: payload.title_en,
      title_ht: payload.title_ht,
      description_fr: payload.description,
      description_en: payload.description_en,
      description_ht: payload.description_ht,
      status: payload.status,
      publication_status: payload.publication_status,
      published_at: payload.published_at,
      department: payload.department,
      city: payload.city,
      theme: payload.theme,
      year: payload.year,
      lat: payload.lat,
      lng: payload.lng,
      image_url: payload.image_url,
      results: payload.results,
      budget: payload.budget,
      source_note: payload.source_note
    };
    const created = (await supabaseFetch('projects', { method: 'POST', prefer: 'return=representation', body: row }))[0];
    projectId = created.id;
    if (uploadedImages.length) {
      await supabaseFetch('project_images', {
        method: 'POST',
        body: uploadedImages.map((image_url, sort_order) => ({ project_id: projectId, image_url, sort_order }))
      });
    }
  } else {
    const info = getDB().prepare(`
      INSERT INTO projects (title, title_en, title_ht, description, description_en, description_ht, status, publication_status, date, published_at, department, city, theme, year, lat, lng, image, image_url, results, budget, source_note, created_at, updated_at)
      VALUES (@title, @title_en, @title_ht, @description, @description_en, @description_ht, @status, @publication_status, @date, @published_at, @department, @city, @theme, @year, @lat, @lng, @image_url, @image_url, @results, @budget, @source_note, @created_at, @updated_at)
    `).run(payload);
    projectId = info.lastInsertRowid;
    const stmt = getDB().prepare('INSERT INTO project_images (project_id, image_data, image_url, sort_order) VALUES (?, ?, ?, ?)');
    uploadedImages.forEach((image, index) => stmt.run(projectId, image, image, index));
  }
  await audit(actor, 'project.create', 'projects', projectId, { title: payload.title });
  return getProject(projectId);
}

async function deleteProject(id, actor) {
  if (hasSupabase) {
    await supabaseFetch('project_images', { method: 'DELETE', params: { project_id: `eq.${id}` } });
    await supabaseFetch('projects', { method: 'DELETE', params: { id: `eq.${id}` } });
  } else {
    getDB().prepare('DELETE FROM project_images WHERE project_id = ?').run(id);
    getDB().prepare('DELETE FROM projects WHERE id = ?').run(id);
  }
  await audit(actor, 'project.delete', 'projects', id);
}

async function createContact(data) {
  const payload = {
    name: data.name || '',
    email: data.email || '',
    phone: data.phone || '',
    subject: data.subject || '',
    message: data.message || '',
    date: now(),
    status: 'new',
    read: 0
  };
  if (hasSupabase) {
    await supabaseFetch('contacts', { method: 'POST', body: payload });
  } else {
    getDB().prepare('INSERT INTO contacts (name, email, phone, subject, message, date, status, read) VALUES (@name, @email, @phone, @subject, @message, @date, @status, @read)').run(payload);
  }
}

async function listContacts() {
  if (hasSupabase) {
    return supabaseFetch('contacts', { params: { select: '*', order: 'date.desc' } });
  }
  return getDB().prepare('SELECT * FROM contacts ORDER BY date DESC').all();
}

async function markContactRead(id, actor) {
  if (hasSupabase) {
    await supabaseFetch('contacts', { method: 'PATCH', params: { id: `eq.${id}` }, body: { read: 1, status: 'read' } });
  } else {
    getDB().prepare('UPDATE contacts SET read = 1, status = ? WHERE id = ?').run('read', id);
  }
  await audit(actor, 'contact.read', 'contacts', id);
}

async function createSubscriber(data) {
  const payload = {
    email: data.email || '',
    name: data.name || '',
    lang: data.lang || 'fr',
    status: 'subscribed',
    created_at: now()
  };
  if (hasSupabase) {
    try {
      await supabaseFetch('newsletter_subscribers', { method: 'POST', body: payload });
    } catch (err) {
      if (isDuplicateError(err)) return { duplicate: true };
      throw err;
    }
  } else {
    try {
      getDB().prepare('INSERT INTO newsletter_subscribers (email, name, lang, status, created_at) VALUES (@email, @name, @lang, @status, @created_at)').run(payload);
    } catch (err) {
      if (isDuplicateError(err)) return { duplicate: true };
      throw err;
    }
  }
  return { duplicate: false };
}

async function createVolunteer(data) {
  const payload = {
    name: data.name || '',
    email: data.email || '',
    phone: data.phone || '',
    skills: data.skills || '',
    availability: data.availability || '',
    message: data.message || '',
    type: data.type || 'volunteer',
    status: 'new',
    created_at: now()
  };
  if (hasSupabase) {
    await supabaseFetch('volunteers', { method: 'POST', body: payload });
  } else {
    getDB().prepare(`
      INSERT INTO volunteers (name, email, phone, skills, availability, message, type, status, created_at)
      VALUES (@name, @email, @phone, @skills, @availability, @message, @type, @status, @created_at)
    `).run(payload);
  }
}

async function createDonation(data) {
  const payload = {
    donor_name: data.donor_name || 'Anonymous',
    donor_email: data.donor_email || '',
    amount: Number(data.amount || 0),
    currency: String(data.currency || 'USD').toUpperCase(),
    payment_method: data.payment_method || 'stripe',
    frequency: data.frequency || 'once',
    status: 'pending',
    provider: data.payment_method || 'stripe',
    metadata: hasSupabase ? (data.metadata || {}) : JSON.stringify(data.metadata || {}),
    created_at: now(),
    updated_at: now()
  };
  if (hasSupabase) {
    const created = (await supabaseFetch('donations', { method: 'POST', prefer: 'return=representation', body: payload }))[0];
    return created;
  }
  const info = getDB().prepare(`
    INSERT INTO donations (donor_name, donor_email, amount, currency, payment_method, frequency, status, provider, metadata, created_at, updated_at)
    VALUES (@donor_name, @donor_email, @amount, @currency, @payment_method, @frequency, @status, @provider, @metadata, @created_at, @updated_at)
  `).run(payload);
  return { ...payload, id: info.lastInsertRowid };
}

async function updateDonation(id, patch) {
  const payload = { ...patch, updated_at: now() };
  if (hasSupabase) {
    const rows = await supabaseFetch('donations', { method: 'PATCH', params: { id: `eq.${id}` }, prefer: 'return=representation', body: payload });
    return rows[0];
  }
  const fields = Object.keys(payload);
  const setSql = fields.map((key) => `${key} = @${key}`).join(', ');
  getDB().prepare(`UPDATE donations SET ${setSql} WHERE id = @id`).run({ ...payload, id });
  return getDB().prepare('SELECT * FROM donations WHERE id = ?').get(id);
}

async function findDonationByProviderSession(providerSessionId) {
  if (!providerSessionId) return null;
  if (hasSupabase) {
    const rows = await supabaseFetch('donations', { params: { select: '*', provider_session_id: `eq.${providerSessionId}`, limit: 1 } });
    return rows[0] || null;
  }
  return getDB().prepare('SELECT * FROM donations WHERE provider_session_id = ?').get(providerSessionId) || null;
}

async function addDonationEvent(data) {
  const payload = {
    donation_id: data.donation_id || null,
    provider: data.provider,
    event_type: data.event_type || '',
    event_id: data.event_id || `${data.provider}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    payload: hasSupabase ? (data.payload || {}) : JSON.stringify(data.payload || {}),
    created_at: now()
  };
  if (hasSupabase) {
    try {
      await supabaseFetch('donation_events', { method: 'POST', body: payload });
    } catch (err) {
      if (!isDuplicateError(err)) throw err;
    }
  } else {
    try {
      getDB().prepare(`
        INSERT INTO donation_events (donation_id, provider, event_type, event_id, payload, created_at)
        VALUES (@donation_id, @provider, @event_type, @event_id, @payload, @created_at)
      `).run(payload);
    } catch (err) {
      if (!isDuplicateError(err)) throw err;
    }
  }
}

async function donationStats() {
  if (hasSupabase) {
    const rows = await supabaseFetch('donations', { params: { select: 'amount,status', status: 'neq.failed' } });
    const paid = rows.filter((row) => row.status !== 'failed');
    const total = paid.reduce((sum, row) => sum + Number(row.amount || 0), 0);
    return { total_raised: total, total_donations: paid.length, avg_donation: paid.length ? total / paid.length : 0 };
  }
  return getDB().prepare(`
    SELECT
      COALESCE(SUM(amount), 0) as total_raised,
      COUNT(*) as total_donations,
      COALESCE(AVG(amount), 0) as avg_donation
    FROM donations WHERE status != 'failed'
  `).get();
}

async function listDonations() {
  if (hasSupabase) {
    return supabaseFetch('donations', { params: { select: '*', order: 'created_at.desc' } });
  }
  return getDB().prepare('SELECT * FROM donations ORDER BY created_at DESC').all();
}

// Agregation des dons par mois, pour le rapport financier de l'admin.
async function donationsMonthlyReport({ year } = {}) {
  const donations = await listDonations();
  const targetYear = Number(year) || new Date().getFullYear();
  const rates = await getSettings();

  const toHtg = (amount, currency) => {
    const value = Number(amount || 0);
    if (currency === 'USD') return value * Number(rates.RATE_USD || 1);
    if (currency === 'EUR') return value * Number(rates.RATE_EUR || 1);
    return value;
  };

  const months = Array.from({ length: 12 }, (_, index) => ({
    month: index + 1,
    count: 0,
    paid_count: 0,
    pending_count: 0,
    total_htg: 0
  }));

  donations.forEach((donation) => {
    const date = new Date(donation.created_at);
    if (Number.isNaN(date.getTime()) || date.getFullYear() !== targetYear) return;
    const bucket = months[date.getMonth()];
    bucket.count += 1;
    if (donation.status === 'paid') {
      bucket.paid_count += 1;
      bucket.total_htg += toHtg(donation.amount, donation.currency);
    } else if (donation.status === 'pending') {
      bucket.pending_count += 1;
    }
  });

  return {
    year: targetYear,
    months,
    total_htg: months.reduce((sum, m) => sum + m.total_htg, 0),
    total_paid: months.reduce((sum, m) => sum + m.paid_count, 0)
  };
}

async function getDonation(id) {
  if (hasSupabase) {
    const rows = await supabaseFetch('donations', { params: { select: '*', id: `eq.${id}`, limit: 1 } });
    return rows[0] || null;
  }
  return getDB().prepare('SELECT * FROM donations WHERE id = ?').get(id) || null;
}

async function publicStats() {
  const settings = await getSettings();
  const projectData = await listProjects({ admin: false, limit: 100 });
  const donationData = await donationStats();
  let volunteers = Number(settings.STAT_VOLUNTEERS || 0);
  let partners = Number(settings.STAT_PARTNERS || 0);

  if (!hasSupabase) {
    volunteers = volunteers || getDB().prepare("SELECT COUNT(*) as count FROM volunteers WHERE type = 'volunteer'").get().count;
    partners = partners || getDB().prepare("SELECT COUNT(*) as count FROM partners WHERE status = 'published'").get().count;
  }

  return {
    beneficiaries: Number(settings.STAT_BENEFICIARIES || 0),
    activeProjects: projectData.projects.filter((p) => p.status === 'active').length,
    countries: Number(settings.STAT_COUNTRIES || 1),
    volunteers,
    yearsActive: Number(settings.STAT_YEARS_ACTIVE || 0),
    partnerOrgs: partners,
    totalRaised: donationData.total_raised || 0
  };
}

async function getAdminUserByUsername(username) {
  if (hasSupabase) {
    const rows = await supabaseFetch('admin_profiles', { params: { select: '*', username: `eq.${username}`, limit: 1 } });
    const row = rows[0];
    return row ? { ...row, password: row.password_hash } : null;
  }
  return getDB().prepare('SELECT * FROM users WHERE username = ?').get(username);
}

async function getAdminUserById(id) {
  if (hasSupabase) {
    const rows = await supabaseFetch('admin_profiles', { params: { select: '*', id: `eq.${id}`, limit: 1 } });
    const row = rows[0];
    return row ? { ...row, password: row.password_hash } : null;
  }
  return getDB().prepare('SELECT * FROM users WHERE id = ?').get(id);
}

async function listAdminUsers() {
  if (hasSupabase) {
    return (await supabaseFetch('admin_profiles', { params: { select: 'id,username,role,mfa_enabled,created_at,last_login_at', order: 'username.asc' } }))
      .map((u) => ({ id: u.id, username: u.username, role: u.role, mfa_enabled: Boolean(u.mfa_enabled) }));
  }
  return getDB().prepare('SELECT id, username, role, mfa_enabled, created_at, last_login_at FROM users ORDER BY username').all();
}

async function createAdminUser(data, actor) {
  const payload = {
    username: data.username,
    password_hash: bcrypt.hashSync(data.password, 12),
    role: data.role || 'editor',
    mfa_enabled: 0,
    created_at: now()
  };
  if (hasSupabase) {
    const created = (await supabaseFetch('admin_profiles', { method: 'POST', prefer: 'return=representation', body: payload }))[0];
    await audit(actor, 'admin_user.create', 'admin_profiles', created.id, { username: payload.username, role: payload.role });
    return created;
  }
  const info = getDB().prepare('INSERT INTO users (username, password, role, mfa_enabled, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(payload.username, payload.password_hash, payload.role, 0, payload.created_at);
  await audit(actor, 'admin_user.create', 'users', info.lastInsertRowid, { username: payload.username, role: payload.role });
  return { id: info.lastInsertRowid, username: payload.username, role: payload.role };
}

async function updateAdminPassword(id, passwordHash) {
  if (hasSupabase) {
    await supabaseFetch('admin_profiles', { method: 'PATCH', params: { id: `eq.${id}` }, body: { password_hash: passwordHash } });
  } else {
    getDB().prepare('UPDATE users SET password = ? WHERE id = ?').run(passwordHash, id);
  }
}

async function deleteAdminUser(id, actor) {
  if (hasSupabase) {
    await supabaseFetch('admin_profiles', { method: 'DELETE', params: { id: `eq.${id}` } });
  } else {
    getDB().prepare('DELETE FROM users WHERE id = ?').run(id);
  }
  await audit(actor, 'admin_user.delete', 'admin_profiles', id);
}

async function touchAdminLogin(id) {
  if (hasSupabase) {
    await supabaseFetch('admin_profiles', { method: 'PATCH', params: { id: `eq.${id}` }, body: { last_login_at: now() } });
  } else {
    getDB().prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(now(), id);
  }
}

async function updateNews(id, data, actor) {
  const patch = {};
  const fields = ['title', 'title_en', 'title_ht', 'content', 'content_en', 'content_ht',
    'excerpt', 'excerpt_en', 'excerpt_ht', 'category', 'author', 'status', 'source_note',
    'seo_title', 'seo_description'];
  fields.forEach((field) => { if (data[field] !== undefined) patch[field] = data[field]; });

  if (data.date || data.published_at) {
    patch.published_at = data.published_at || data.date;
    patch.date = patch.published_at;
  }
  if (data.image && String(data.image).startsWith('data:')) {
    patch.image_url = await uploadDataUrl(data.image, 'news');
  }
  if (data.title) patch.slug = data.slug || slugify(data.title);
  if (!Object.keys(patch).length) throw new Error('Aucun champ modifiable fourni.');

  if (hasSupabase) {
    const row = mapNewsToSupabase(patch);
    delete row.date;
    await supabaseFetch('news_articles', { method: 'PATCH', params: { id: `eq.${id}` }, body: row });
  } else {
    const setSql = Object.keys(patch).map((key) => `${key} = @${key}`).join(', ');
    getDB().prepare(`UPDATE news SET ${setSql}, updated_at = @updated_at WHERE id = @id`)
      .run({ ...patch, id, updated_at: now() });
  }
  await audit(actor, 'news.update', 'news_articles', id, { fields: Object.keys(patch) });
  return { success: true };
}

function mapNewsToSupabase(patch) {
  const map = { title: 'title_fr', content: 'content_fr', excerpt: 'excerpt_fr' };
  return Object.entries(patch).reduce((acc, [key, value]) => {
    acc[map[key] || key] = value;
    return acc;
  }, {});
}

async function updateProject(id, data, actor) {
  const patch = {};
  const fields = ['title', 'title_en', 'title_ht', 'description', 'description_en', 'description_ht',
    'status', 'publication_status', 'department', 'city', 'theme', 'results', 'source_note'];
  fields.forEach((field) => { if (data[field] !== undefined) patch[field] = data[field]; });
  ['lat', 'lng', 'budget', 'year', 'beneficiaries'].forEach((field) => {
    if (data[field] !== undefined && data[field] !== null && data[field] !== '') patch[field] = Number(data[field]);
  });
  // Ville ou departement change et pas de lat/lng explicite fourni : replace
  // le point sur la nouvelle commune (ou a defaut le chef-lieu du departement).
  if ((data.city !== undefined || data.department !== undefined) && patch.lat === undefined && patch.lng === undefined) {
    const autoZone = coordsForCity(data.city);
    const autoCoords = autoZone || coordsForDepartment(data.department);
    if (autoCoords) { patch.lat = autoCoords.lat; patch.lng = autoCoords.lng; }
    if (autoZone && data.department === undefined) patch.department = autoZone.department;
  }

  const uploaded = [];
  for (const image of data.images || []) uploaded.push(await uploadDataUrl(image, 'projects'));
  if (uploaded.length) patch.image_url = uploaded[0];
  if (!Object.keys(patch).length && !uploaded.length) throw new Error('Aucun champ modifiable fourni.');

  if (hasSupabase) {
    const map = { title: 'title_fr', description: 'description_fr' };
    const row = Object.entries(patch).reduce((acc, [key, value]) => {
      acc[map[key] || key] = value;
      return acc;
    }, {});
    if (Object.keys(row).length) {
      await supabaseFetch('projects', { method: 'PATCH', params: { id: `eq.${id}` }, body: row });
    }
    if (uploaded.length) {
      await supabaseFetch('project_images', {
        method: 'POST',
        body: uploaded.map((image_url, sort_order) => ({ project_id: id, image_url, sort_order }))
      });
    }
  } else {
    if (Object.keys(patch).length) {
      const setSql = Object.keys(patch).map((key) => `${key} = @${key}`).join(', ');
      getDB().prepare(`UPDATE projects SET ${setSql}, updated_at = @updated_at WHERE id = @id`)
        .run({ ...patch, id, updated_at: now() });
    }
    const stmt = getDB().prepare('INSERT INTO project_images (project_id, image_data, image_url, sort_order) VALUES (?, ?, ?, ?)');
    uploaded.forEach((image, index) => stmt.run(id, image, image, index));
  }
  await audit(actor, 'project.update', 'projects', id, { fields: Object.keys(patch) });
  return getProject(id);
}

async function updateAdminUser(id, patch, actor) {
  const allowed = {};
  if (patch.role) allowed.role = patch.role;
  if (patch.email !== undefined) allowed.email = patch.email;
  if (patch.mfa_enabled !== undefined) allowed.mfa_enabled = patch.mfa_enabled ? 1 : 0;
  if (patch.mfa_secret !== undefined) allowed.mfa_secret = patch.mfa_secret;
  if (!Object.keys(allowed).length) throw new Error('Aucun champ modifiable fourni.');

  if (hasSupabase) {
    await supabaseFetch('admin_profiles', { method: 'PATCH', params: { id: `eq.${id}` }, body: allowed });
  } else {
    const setSql = Object.keys(allowed).map((key) => `${key} = @${key}`).join(', ');
    getDB().prepare(`UPDATE users SET ${setSql} WHERE id = @id`).run({ ...allowed, id });
  }
  await audit(actor, 'admin_user.update', 'admin_profiles', id, { fields: Object.keys(allowed) });
}

async function bumpTokenVersion(id) {
  if (hasSupabase) {
    const user = await getAdminUserById(id);
    await supabaseFetch('admin_profiles', {
      method: 'PATCH',
      params: { id: `eq.${id}` },
      body: { token_version: Number(user && user.token_version || 0) + 1 }
    });
  } else {
    getDB().prepare('UPDATE users SET token_version = COALESCE(token_version, 0) + 1 WHERE id = ?').run(id);
  }
}

async function saveBackupCodes(userId, hashes) {
  if (hasSupabase) {
    await supabaseFetch('mfa_backup_codes', { method: 'DELETE', params: { user_id: `eq.${userId}` } });
    await supabaseFetch('mfa_backup_codes', {
      method: 'POST',
      body: hashes.map((code_hash) => ({ user_id: userId, code_hash, created_at: now() }))
    });
    return;
  }
  const db = getDB();
  db.prepare('DELETE FROM mfa_backup_codes WHERE user_id = ?').run(userId);
  const stmt = db.prepare('INSERT INTO mfa_backup_codes (user_id, code_hash, created_at) VALUES (?, ?, ?)');
  hashes.forEach((hash) => stmt.run(userId, hash, now()));
}

async function listBackupCodes(userId) {
  if (hasSupabase) {
    return supabaseFetch('mfa_backup_codes', { params: { select: '*', user_id: `eq.${userId}` } });
  }
  return getDB().prepare('SELECT * FROM mfa_backup_codes WHERE user_id = ?').all(userId);
}

async function consumeBackupCode(id) {
  if (hasSupabase) {
    await supabaseFetch('mfa_backup_codes', { method: 'PATCH', params: { id: `eq.${id}` }, body: { used_at: now() } });
  } else {
    getDB().prepare('UPDATE mfa_backup_codes SET used_at = ? WHERE id = ?').run(now(), id);
  }
}

async function listAuditLogs({ limit = 100 } = {}) {
  if (hasSupabase) {
    return supabaseFetch('audit_logs', { params: { select: '*', order: 'created_at.desc', limit } });
  }
  return getDB().prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?').all(limit);
}

async function dashboardStats() {
  const [news, projects, contacts, donations, content] = await Promise.all([
    listNews({ admin: true, limit: 100 }),
    listProjects({ admin: true, limit: 100 }),
    listContacts(),
    listDonations(),
    listContent(true)
  ]);

  const paid = donations.filter((d) => d.status === 'paid');
  const activity = (await listAuditLogs({ limit: 12 })).map((log) => ({
    action: log.action,
    actor: log.actor_username,
    created_at: log.created_at
  }));

  return {
    contacts: contacts.length,
    unread_contacts: contacts.filter((c) => !c.read).length,
    news: news.total,
    projects: projects.total,
    volunteers: await repositories.volunteers.count(),
    subscribers: await repositories.subscribers.count(),
    donations: donations.length,
    donations_total: paid.reduce((sum, d) => sum + Number(d.amount || 0), 0),
    donations_pending: donations.filter((d) => d.status === 'pending').length,
    drafts: [
      ...news.articles.filter((n) => n.status !== 'published'),
      ...projects.projects.filter((p) => p.publication_status !== 'published'),
      ...content.filter((c) => c.status !== 'published')
    ].length,
    recent_activity: activity,
    dataSource: hasSupabase ? 'supabase' : 'sqlite-fallback'
  };
}

// Depots generiques (equipe, temoignages, partenaires, impact, rapports, benevoles, abonnes, medias).
const { createRepository, ENTITY_SPECS } = require('./repository');

const repositories = Object.entries(ENTITY_SPECS).reduce((acc, [name, spec]) => {
  acc[name] = createRepository(spec, { hasSupabase, supabaseFetch, uploadDataUrl, audit });
  return acc;
}, {});

module.exports = {
  hasSupabase,
  uploadDataUrl,
  audit,
  repositories,
  updateNews,
  updateProject,
  updateAdminUser,
  bumpTokenVersion,
  saveBackupCodes,
  listBackupCodes,
  consumeBackupCode,
  listAuditLogs,
  getSettings,
  upsertSettings,
  listContent,
  upsertContent,
  deleteContent,
  listContentByZone,
  listZonesGrouped,
  reorderContentZone,
  listNews,
  getNewsBySlug,
  createNews,
  deleteNews,
  listProjects,
  getProject,
  createProject,
  deleteProject,
  createContact,
  listContacts,
  markContactRead,
  createSubscriber,
  createVolunteer,
  createDonation,
  updateDonation,
  findDonationByProviderSession,
  addDonationEvent,
  donationStats,
  listDonations,
  getDonation,
  donationsMonthlyReport,
  publicStats,
  getAdminUserByUsername,
  getAdminUserById,
  listAdminUsers,
  createAdminUser,
  updateAdminPassword,
  deleteAdminUser,
  touchAdminLogin,
  dashboardStats,
  slugify
};
