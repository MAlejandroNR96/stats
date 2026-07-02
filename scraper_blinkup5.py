#!/usr/bin/env python3
"""
Scraper para Prode En Linea - Grupo BlinkUP5 (Mundial 2026).

Flujo:
  1. Hace login en prodeenlinea.com
  2. Descarga la pagina del grupo y extrae la tabla "General" (totales por
     usuario: Pos, Usuario, Plenos, Pts)
  3. Descarga data.xlsx desde https://ulioces.github.io/prodevolution/data.xlsx
  4. Agrega (o actualiza) una nueva fila al xlsx con la fecha actual
     y los puntos/plenos acumulados de cada participante
  5. Guarda el xlsx actualizado localmente

Requisitos:
    pip install requests beautifulsoup4 truststore openpyxl

Credenciales (en orden de prioridad):
    1) Argumentos  --user --pass
    2) Variables de entorno  PRODE_USER  PRODE_PASS
    3) Archivo .env  en el directorio del script

Uso:
    python scraper_blinkup5.py
    python scraper_blinkup5.py --date 03/07          # forzar fecha de la fila
    python scraper_blinkup5.py --out porra_datos.xlsx
"""

import argparse
import os
import re
import sys
from datetime import date

import requests
from bs4 import BeautifulSoup

try:
    import truststore
    truststore.inject_into_ssl()
except ImportError:
    pass

DEFAULT_GROUP_URL = "https://prodeenlinea.com/Mundial-2026/grupos/31981-BlinkUP5"
LOGIN_URL = "https://prodeenlinea.com/logic.php"
AJAX_URL = "https://prodeenlinea.com/scripts/resultado_ajax.php"  # conservado por compatibilidad, no usado
XLSX_URL = "https://ulioces.github.io/prodevolution/data.xlsx"
UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
)


def load_env_file(path=".env"):
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def login(session, user, pwd):
    r = session.post(
        LOGIN_URL,
        data={"carga": "ingresar", "usuario": user, "pass": pwd, "recordar": "true"},
        timeout=30, allow_redirects=False,
    )
    r.raise_for_status()
    if r.text.strip() != "OK":
        print(f"Login fallido: {r.text.strip()!r}", file=sys.stderr)
        sys.exit(2)


def scrape_general(session, group_url):
    """Devuelve dict {usuario: {"pos":, "plenos":, "pts":}} de #Tabla_Usuarios."""
    r = session.get(group_url, timeout=30, allow_redirects=False)
    if r.status_code in (301, 302, 303, 307):
        print(f"Sesion invalida (redirige a {r.headers.get('Location')}).", file=sys.stderr)
        sys.exit(2)
    r.raise_for_status()
    soup = BeautifulSoup(r.text, "html.parser")
    table = soup.select_one("#Tabla_Usuarios")
    if table is None:
        print("No se encontro #Tabla_Usuarios (¿sesion expirada?).", file=sys.stderr)
        sys.exit(1)

    # ademas: id_campeonato y opciones del select "Por grupos" (fechas) para AJAX
    m = re.search(r"id_campeonato\s*=\s*(\d+)\s*;", r.text)
    id_campeonato = int(m.group(1)) if m else None

    users = {}
    for tr in table.select("tbody tr"):
        onclick = tr.get("onclick", "")
        mu = re.search(r"ver_usuario_fase\('(\d+)','([^']+)'", onclick)
        tds = tr.find_all("td")
        if not mu or len(tds) < 4:
            continue
        users[mu.group(2)] = {
            "id": mu.group(1),
            "pos": tds[0].get_text(strip=True),
            "plenos": tds[2].get_text(strip=True),
            "pts": tds[3].get_text(strip=True),
        }
    # select #tabla_fechas -> valores de fecha para AJAX
    fechas = []
    sel = soup.select_one("#tabla_fechas select.fase_change")
    if sel:
        for opt in sel.find_all("option"):
            v = opt.get("value", "")
            if v.isdigit():
                fechas.append(v)
    return users, id_campeonato, fechas


def download_xlsx(url):
    r = requests.get(url, headers={"User-Agent": UA}, timeout=30)
    r.raise_for_status()
    return r.content


def load_workbook(content):
    from openpyxl import load_workbook
    from io import BytesIO
    return load_workbook(BytesIO(content))


def save_workbook(wb, path):
    wb.save(path)


def get_participants_from_header(ws):
    """Devuelve lista de nombres de participantes segun el header de la hoja."""
    header = [c.value for c in ws[1]]
    parts = []
    for col in header[1:]:
        if col and isinstance(col, str) and col.endswith("_pts"):
            parts.append(col[:-4])
    return parts, header


def upsert_row(ws, fecha, totals, participants):
    """Inserta o actualiza la fila con `fecha` dada.
    totals: dict {participant: {"pts": str/int, "plenos": str/int}}
    """
    # buscar columna fecha (col 1)
    fecha_col = 1
    # buscar fila existente con esa fecha
    target_row = None
    found = False
    for row in range(2, ws.max_row + 1):
        if str(ws.cell(row=row, column=fecha_col).value) == fecha:
            target_row = row
            found = True
            break

    if target_row is None:
        target_row = ws.max_row + 1

    ws.cell(row=target_row, column=fecha_col, value=fecha)
    # mapear participantes a columnas segun header
    header = [c.value for c in ws[1]]
    col_for = {}
    for idx, col_name in enumerate(header, start=1):
        col_for[col_name] = idx
    for p in participants:
        if p not in totals:
            print(f"Aviso: participante {p!r} no esta en la tabla de prodeeonlinea.", file=sys.stderr)
            pts = ""
            pl = ""
        else:
            pts = totals[p]["pts"]
            pl = totals[p]["plenos"]
        ci_pts = col_for.get(f"{p}_pts")
        ci_pl = col_for.get(f"{p}_pl")
        if ci_pts:
            ws.cell(row=target_row, column=ci_pts, value=pts)
        if ci_pl:
            ws.cell(row=target_row, column=ci_pl, value=pl)
    return target_row, not found


def main():
    load_env_file()

    ap = argparse.ArgumentParser(description="Scraper Prode + actualizador xlsx")
    ap.add_argument("--url", default=DEFAULT_GROUP_URL, help="URL del grupo")
    ap.add_argument("--out", default="porra_datos.xlsx", help="XLSX de salida")
    ap.add_argument("--user", default=os.environ.get("PRODE_USER", ""))
    ap.add_argument("--pass", dest="password", default=os.environ.get("PRODE_PASS", ""))
    ap.add_argument("--date", default="", help="Fecha DD/MM para la fila (default: ultimo partido)")
    ap.add_argument("--xlsx-url", default=XLSX_URL, help="URL del data.xlsx remoto")
    args = ap.parse_args()

    if not args.user or not args.password:
        print("Faltan credenciales (PRODE_USER/PRODE_PASS o --user/--pass).", file=sys.stderr)
        sys.exit(2)

    session = requests.Session()
    session.headers.update({"User-Agent": UA})

    print(f"Login como {args.user} ...", file=sys.stderr)
    login(session, args.user, args.password)

    print("Scrapeando tabla General del grupo...", file=sys.stderr)
    users, id_campeonato, fechas = scrape_general(session, args.url)
    if not users:
        print("No se encontraron usuarios.", file=sys.stderr)
        sys.exit(1)
    print(f"  Usuarios: {list(users.keys())}", file=sys.stderr)

    # fecha de la nueva fila: por defecto, la fecha de hoy
    if args.date:
        fecha = args.date
    else:
        fecha = date.today().strftime("%d/%m")
    print(f"Fecha de la fila: {fecha}", file=sys.stderr)

    totals = {u: {"pts": v["pts"], "plenos": v["plenos"]} for u, v in users.items()}

    print(f"Descargando xlsx: {args.xlsx_url}", file=sys.stderr)
    content = download_xlsx(args.xlsx_url)
    wb = load_workbook(content)
    ws = wb.active
    participants, header = get_participants_from_header(ws)
    print(f"  Participantes en xlsx: {participants}", file=sys.stderr)

    # comparar conjuntos
    set_xlsx = set(participants)
    set_prode = set(totals.keys())
    missing = set_xlsx - set_prode
    extra = set_prode - set_xlsx
    if missing:
        print(f"  Faltan en prodeeonlinea: {missing}", file=sys.stderr)
    if extra:
        print(f"  Sobran en prodeeonlinea (se ignoran): {extra}", file=sys.stderr)

    row, is_new = upsert_row(ws, fecha, totals, participants)
    action = "Agregada" if is_new else "Actualizada"
    print(f"  {action} fila {row} con fecha {fecha}.", file=sys.stderr)

    save_workbook(wb, args.out)
    print(f"XLSX guardado en: {args.out}", file=sys.stderr)

    # mostrar tabla final en consola
    print("\nResumen xlsx actualizado:", file=sys.stderr)
    for row in ws.iter_rows(values_only=True):
        print("  ".join("" if v is None else str(v) for v in row), file=sys.stderr)


if __name__ == "__main__":
    main()