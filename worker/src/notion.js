// Llamadas a Notion. NOTION_API_KEY vive solo en Cloudflare (wrangler secret).
const NOTION = 'https://api.notion.com/v1', VERSION = '2025-09-03';
export const HEROES = '443a8b71-bcb6-8124-b94d-000b9fa45cc7';
export async function notion(path, env, init = {}) {
  const r = await fetch(NOTION + path, { method: 'POST', ...init, headers: { Authorization: 'Bearer ' + env.NOTION_API_KEY, 'Notion-Version': VERSION, ...init.headers } });
  if (!r.ok) throw Object.assign(Error('Notion ' + r.status + ' en ' + path.split('/')[1]), { status: r.status }); return r.json();
}
export const post = (path, env, body) => notion(path, env, { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
