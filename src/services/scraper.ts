import * as cheerio from 'cheerio';

// Workaround para desarrollo local en Windows: el certificado de
// prodeenlinea.com tiene la cadena incompleta y Node no usa el almacen del
// SO por defecto. En produccion (Linux/Neon) NO activar esta opcion.
if (process.env.PRODE_TLS_INSECURE === '1') {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
}

const LOGIN_URL = 'https://prodeenlinea.com/logic.php';
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export type GeneralRow = {
  id: string;
  usuario: string;
  pos: string;
  plenos: string;
  pts: string;
};

/**
 * Hace login en prodeenlinea.com y devuelve un map de cookies.
 * Lanza Error si las credenciales son invalidas.
 */
async function login(user: string, pass: string): Promise<Record<string, string>> {
  const jar: Record<string, string> = {};

  // 1. GET previo (opcional, para sembrar cookies de sesion)
  const tokRes = await fetch('https://prodeenlinea.com/', {
    headers: { 'User-Agent': UA },
  });
  setCookies(jar, tokRes.headers.getSetCookie?.() ?? []);

  // 2. POST login
  const body = new URLSearchParams({
    carga: 'ingresar',
    usuario: user,
    pass,
    recordar: 'true',
  });
  const res = await fetch(LOGIN_URL, {
    method: 'POST',
    headers: {
      'User-Agent': UA,
      'Content-Type': 'application/x-www-form-urlencoded',
      Cookie: cookieHeader(jar),
    },
    body,
    redirect: 'manual',
  });
  setCookies(jar, res.headers.getSetCookie?.() ?? []);

  const text = (await res.text()).trim();
  if (text !== 'OK') {
    throw new Error(`Login fallido: ${text}`);
  }
  return jar;
}

function setCookies(jar: Record<string, string>, cookies: string[]) {
  for (const c of cookies) {
    const [pair] = c.split(';');
    const idx = pair.indexOf('=');
    if (idx > 0) {
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      if (k) jar[k] = v;
    }
  }
}

function cookieHeader(jar: Record<string, string>): string {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

/**
 * Scrapea la tabla "General" embebida en el HTML del grupo.
 * Devuelve lista de { id, usuario, pos, plenos, pts }.
 */
export async function scrapeGeneral(
  groupUrl: string,
  user: string,
  pass: string,
): Promise<GeneralRow[]> {
  const jar = await login(user, pass);

  const res = await fetch(groupUrl, {
    headers: { 'User-Agent': UA, Cookie: cookieHeader(jar) },
    redirect: 'manual',
  });
  if (res.status >= 300 && res.status < 400) {
    throw new Error(`Sesion invalida (redirige a ${res.headers.get('Location')}).`);
  }
  if (!res.ok) {
    throw new Error(`Error HTTP ${res.status} al descargar el grupo.`);
  }
  const html = await res.text();
  const $ = cheerio.load(html);

  const rows: GeneralRow[] = [];
  $('#Tabla_Usuarios tbody tr').each((_, el) => {
    const $tr = $(el);
    const onclick = $tr.attr('onclick') ?? '';
    const m = onclick.match(/ver_usuario_fase\('(\d+)','([^']+)'/);
    const tds = $tr.find('td');
    if (!m || tds.length < 4) return;
    rows.push({
      id: m[1],
      usuario: m[2],
      pos: $(tds[0]).text().trim(),
      plenos: $(tds[2]).text().trim(),
      pts: $(tds[3]).text().trim(),
    });
  });

  return rows;
}