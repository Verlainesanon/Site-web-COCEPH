// Outil ponctuel (pas lance au demarrage serveur) : construit
// public/data/haiti-zones.json a partir des frontieres reelles d'Haiti
// (geoBoundaries, licence ODbL) telechargees dans public/data/. Genere la
// liste complete des 10 departements + 140 communes, chacun avec un point
// de placement (centroide approximatif) et son departement parent, pour
// alimenter la recherche de zone dans l'admin et le placement auto sur la carte.
// A relancer seulement si les fichiers sources sont mis a jour.
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../public/data');

// Correspondance entre le nom brut (source geoBoundaries, melange FR/EN) et
// le nom normalise utilise partout ailleurs dans le projet (DEPARTMENT_COORDS
// dans backend/db/store.js, options du formulaire admin).
const DEPT_NAME_NORMALISE = {
  "Département de l'Ouest": 'Ouest',
  'Département de la Grande-Anse': 'Grand-Anse',
  'Département des Nippes': 'Nippes',
  'Département du Sud-Est': 'Sud-Est',
  'Nord-Ouest Department': 'Nord-Ouest',
  'Département du Nord': 'Nord',
  'Nord-Est Department': 'Nord-Est',
  'Centre Department': 'Centre',
  'Artibonite Department': 'Artibonite',
  'Sud Department': 'Sud'
};

function ringCentroid(ring) {
  let x = 0, y = 0, n = 0;
  ring.forEach(([lng, lat]) => { x += lng; y += lat; n += 1; });
  return [x / n, y / n];
}

// Centroide approximatif : moyenne des points du plus grand anneau exterieur.
// Suffisant pour placer un marqueur dans la bonne commune, pas pour du calcul geodesique precis.
function polyCentroid(geom) {
  if (geom.type === 'Polygon') return ringCentroid(geom.coordinates[0]);
  if (geom.type === 'MultiPolygon') {
    let plusGrand = geom.coordinates[0][0];
    geom.coordinates.forEach((poly) => { if (poly[0].length > plusGrand.length) plusGrand = poly[0]; });
    return ringCentroid(plusGrand);
  }
  return null;
}

function pointInRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect = ((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInGeom(pt, geom) {
  if (geom.type === 'Polygon') return pointInRing(pt, geom.coordinates[0]);
  if (geom.type === 'MultiPolygon') return geom.coordinates.some((poly) => pointInRing(pt, poly[0]));
  return false;
}

const departements = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'haiti-departements.geojson'), 'utf8'));
const communes = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'haiti-adm3.geojson'), 'utf8'));

// Coordonnees reelles des chefs-lieux (memes valeurs que DEPARTMENT_COORDS cote backend).
const CHEFS_LIEUX = {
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

const zones = [];

Object.entries(CHEFS_LIEUX).forEach(([nom, coords]) => {
  zones.push({ name: nom, type: 'departement', department: nom, lat: coords.lat, lng: coords.lng });
});

communes.features.forEach((feature) => {
  const [lng, lat] = polyCentroid(feature.geometry) || [null, null];
  if (lat === null) return;
  let departement = null;
  for (const deptFeature of departements.features) {
    if (pointInGeom([lng, lat], deptFeature.geometry)) {
      departement = DEPT_NAME_NORMALISE[deptFeature.properties.shapeName] || null;
      break;
    }
  }
  // Centroide juste hors des polygones (imprecision de simplification pres
  // d'une frontiere) : rattache au departement dont le chef-lieu est le plus proche.
  if (!departement) {
    let plusProche = null, distanceMin = Infinity;
    Object.entries(CHEFS_LIEUX).forEach(([nom, coords]) => {
      const d = Math.hypot(coords.lat - lat, coords.lng - lng);
      if (d < distanceMin) { distanceMin = d; plusProche = nom; }
    });
    departement = plusProche;
  }
  zones.push({
    name: feature.properties.shapeName,
    type: 'commune',
    department: departement,
    lat: Number(lat.toFixed(4)),
    lng: Number(lng.toFixed(4))
  });
});

fs.writeFileSync(path.join(DATA_DIR, 'haiti-zones.json'), JSON.stringify(zones, null, 2));
console.log(`${zones.length} zones ecrites (${Object.keys(CHEFS_LIEUX).length} departements + ${zones.length - Object.keys(CHEFS_LIEUX).length} communes).`);

const sansDept = zones.filter((z) => z.type === 'commune' && !z.department);
if (sansDept.length) console.warn(`Attention : ${sansDept.length} commune(s) sans departement resolu :`, sansDept.map((z) => z.name));
