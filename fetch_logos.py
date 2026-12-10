"""
Downloads all 69 official company logos from alexengsyn.com using Scrapling,
saves them to web/logos/, and updates jobs.db with each company's logo_path.
"""

from __future__ import annotations

import json
import mimetypes
import sqlite3
from pathlib import Path
from urllib.parse import urljoin

from scrapling.fetchers import Fetcher

ROOT = Path(__file__).resolve().parent
DB_PATH = ROOT / "jobs.db"
LOGOS_DIR = ROOT / "web" / "logos"
BASE_URL = "https://www.alexengsyn.com"
COMPANIES_DIR_URL = BASE_URL + "/lshrkt-lmshrk-blmltq"


def guess_ext(url: str, content: bytes) -> str:
    if content.startswith(b"RIFF") and b"WEBP" in content[:16]:
        return ".webp"
    if content.startswith(b"\x89PNG"):
        return ".png"
    if content.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if content.lstrip().startswith(b"<svg"):
        return ".svg"
    low = url.lower().split("?")[0]
    for ext in (".webp", ".png", ".jpg", ".jpeg", ".svg"):
        if low.endswith(ext):
            return ".jpg" if ext == ".jpeg" else ext
    return ".webp"


def main() -> None:
    LOGOS_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row

    # Ensure logo_path and logo_source_url columns exist
    cols = {r["name"] for r in conn.execute("PRAGMA table_info(companies)").fetchall()}
    if "logo_path" not in cols:
        conn.execute("ALTER TABLE companies ADD COLUMN logo_path TEXT")
    if "logo_source_url" not in cols:
        conn.execute("ALTER TABLE companies ADD COLUMN logo_source_url TEXT")

    companies = conn.execute("SELECT id, name, source_url FROM companies ORDER BY id").fetchall()

    # Fetch the companies directory page once with Scrapling to get every company card's exact logo!
    print(f"Fetching company directory for logos: {COMPANIES_DIR_URL}")
    dir_page = Fetcher.get(COMPANIES_DIR_URL, stealthy_headers=True)
    main_el = dir_page.css("main")[0] if dir_page.css("main") else dir_page

    # Map slug -> logo src from each company column card in directory
    slug_to_logo: dict[str, str] = {}
    for col in main_el.css('[class*="col-lg-"], [class*="col-md-"]'):
        links = [a.attrib.get("href", "").strip() for a in col.css("a") if a.attrib.get("href")]
        imgs = [img.attrib.get("src", "").strip() for img in col.css("img") if img.attrib.get("src")]
        slug = next((h for h in links if h.startswith("/") and h not in ("/", "#")), None)
        if slug and imgs:
            slug_to_logo[slug] = imgs[0]

    print(f"Found {len(slug_to_logo)} logos from directory page.")

    downloaded = 0
    for c in companies:
        cid = c["id"]
        slug = "/" + c["source_url"].split("://", 1)[-1].split("/", 1)[-1]
        img_src = slug_to_logo.get(slug)

        # Fallback: fetch the individual company page with Scrapling if not matched from directory
        if not img_src:
            p = Fetcher.get(c["source_url"], stealthy_headers=True)
            m = p.css("main")[0] if p.css("main") else p
            imgs = [img.attrib.get("src", "").strip() for img in m.css("img") if img.attrib.get("src")]
            if imgs:
                img_src = imgs[0]

        if not img_src:
            print(f"  [{cid:2d}] No logo found for {c['name']}")
            continue

        logo_url = urljoin(BASE_URL, img_src)
        try:
            resp = Fetcher.get(logo_url, stealthy_headers=True)
            body = resp.body
            ext = guess_ext(logo_url, body)
            filename = f"company_{cid:02d}{ext}"
            out_file = LOGOS_DIR / filename
            out_file.write_bytes(body)

            rel_path = f"logos/{filename}"
            conn.execute(
                "UPDATE companies SET logo_path = ?, logo_source_url = ? WHERE id = ?",
                (rel_path, logo_url, cid),
            )
            downloaded += 1
            print(f"  [{cid:2d}/69] {c['name']} -> {rel_path} ({len(body):,} bytes)")
        except Exception as exc:
            print(f"  [{cid:2d}] ERROR downloading {logo_url}: {exc}")

    conn.commit()
    conn.close()
    print(f"\nDownloaded {downloaded}/{len(companies)} official company logos into {LOGOS_DIR}")


if __name__ == "__main__":
    main()
