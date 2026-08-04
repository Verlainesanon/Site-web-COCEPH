// Couche reseau + session admin.

const API_ROOT = window.COCPEH_API_BASE || localStorage.getItem('cocpeh_api_base') || '/api';
export const API = API_ROOT + '/admin';

export const session = {
  get token() { return localStorage.getItem('cocpeh_token'); },
  get username() { return localStorage.getItem('cocpeh_user'); },
  get role() { return localStorage.getItem('cocpeh_role') || 'viewer'; },
  save({ token, username, role }) {
    localStorage.setItem('cocpeh_token', token);
    localStorage.setItem('cocpeh_user', username);
    localStorage.setItem('cocpeh_role', role || 'viewer');
  },
  clear() {
    localStorage.removeItem('cocpeh_token');
    localStorage.removeItem('cocpeh_user');
    localStorage.removeItem('cocpeh_role');
  }
};

const ROLE_LEVELS = { viewer: 1, treasurer: 2, editor: 3, owner: 4, admin: 4 };

export function can(minRole) {
  return (ROLE_LEVELS[session.role] || 0) >= (ROLE_LEVELS[minRole] || 99);
}

export function logout() {
  session.clear();
  location.reload();
}

export async function api(endpoint, { method = 'GET', body, raw = false } = {}) {
  const headers = { Authorization: 'Bearer ' + session.token };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(API + endpoint, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });

  if (res.status === 401 || res.status === 403) {
    if (res.status === 401) logout();
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Acces refuse.');
  }

  if (raw) return res;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erreur API');
  return data;
}

export async function login({ username, password, otp }) {
  const res = await fetch(API + '/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, otp })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || data.error || 'Identifiants incorrects');
    err.code = data.error;
    throw err;
  }
  session.save({ token: data.token, username: data.username, role: data.role });
  return data;
}

// Fichier -> data URL (l'API accepte les data URLs et les televerse vers le stockage).
export function toDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
