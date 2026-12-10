"""
Scrapes the Alexandria Engineers Syndicate 5th Engineering Job Fair post
using Scrapling (https://github.com/D4Vinci/Scrapling) and builds a clean
SQLite database (plus JSON and CSV exports) of all participating companies
and their open positions.
"""

from __future__ import annotations

import csv
import json
import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from scrapling.fetchers import Fetcher

FB_POST_URL = (
    "https://www.facebook.com/100068870933511/posts/1482059157433101/"
    "?rdid=JHQaCZeqrtuG0byz"
)
BASE_PORTAL_URL = "https://www.alexengsyn.com"
DEFAULT_FORUM_PATH = "/mltq-swq-l-ml-lhndsy-3"
DEFAULT_COMPANIES_PATH = "/lshrkt-lmshrk-blmltq"

OUT_DIR = Path(__file__).resolve().parent
DB_PATH = OUT_DIR / "jobs.db"
JSON_PATH = OUT_DIR / "jobs_export.json"
CSV_PATH = OUT_DIR / "jobs_export.csv"

# Banner image identifiers on /lshrkt-lmshrk-blmltq corresponding to partner tiers
TIER_BANNER_MARKERS = {
    "11905-5d4a21bd": "Platinum",
    "11906-a78436a5": "Gold",
    "11907-6a34b174": "Silver",
}

# Department subheaders embedded inside Rowad's numbered list on /rwd
ROWAD_DEPARTMENT_HEADERS = {
    "infra & service buildings": "Infra & Service Buildings",
    "infrastrcuture &service buliding": "Infrastructure & Service Buildings",
    "mep management": "MEP Management",
    "mep team": "MEP Team",
    "procurement & logistics": "Procurement & Logistics",
    "qa/qc": "QA/QC",
}

# Minor source-page typos to normalize in the clean `title` column (raw_text stays verbatim)
TITLE_TYPO_FIXES = [
    (r"^Lectrical Engineer\b", "Electrical Engineer"),
    (r"^lectrical or Mechanical\b", "Electrical or Mechanical"),
    (r"\bCost stimation\b", "Cost Estimation"),
    (r"^instrumentation Engineer\b", "Instrumentation Engineer"),
    (r"^Hse Manager\b", "HSE Manager"),
]

# Regex to match an experience parenthetical, e.g. "( 2–15 years of experience )"
EXPERIENCE_PAREN_RE = re.compile(
    r"\(\s*("
    r"(?:(?:minimum|min\.?|with minimum experience|fresh|team leader|senior|area manager|experien)[^)]*)"
    r"|(?:[+\d][^)]*(?:year|yr|month|exp)[^)]*)"
    r"|(?:fresh\s+graduat[^)]*)"
    r")\s*\)",
    re.IGNORECASE,
)

SHORTLISTED_RE = re.compile(
    r'(?:\s*[-–—]\s*)?(?:["“”\(\[]\s*)?shortlisted(?:\s*["“”\)\]])?',
    re.IGNORECASE,
)


def clean_whitespace(text: str) -> str:
    return re.sub(r"\s+", " ", text.replace("\xa0", " ")).strip()


def scrape_facebook_post(url: str) -> dict[str, Any]:
    """
    Scrapes the target Facebook post using Scrapling's Fetcher.
    Extracts post metadata, album photo count, and discovers the official
    syndicate job-fair portal link embedded in the page's JSON payload.
    """
    print(f"[1/4] Fetching Facebook post with Scrapling: {url}")
    page = Fetcher.get(url, stealthy_headers=True)

    title = page.css("title::text").get() or ""
    og_title = page.css('meta[property="og:title"]::attr(content)').get() or ""
    og_desc = page.css('meta[property="og:description"]::attr(content)').get() or ""

    album_photo_count = None
    post_text = ""
    portal_url = None

    scripts = page.css('script[type="application/json"]::text').getall()
    for raw_script in scripts:
        if "1482059157433101" in raw_script or "alexengsyn.com" in raw_script:
            try:
                data = json.loads(raw_script)
            except json.JSONDecodeError:
                continue

            def walk(obj: Any) -> None:
                nonlocal album_photo_count, post_text, portal_url
                if isinstance(obj, dict):
                    msg = obj.get("message")
                    if (
                        isinstance(msg, dict)
                        and isinstance(msg.get("text"), str)
                        and "كل الشركات.. كل التخصصات" in msg["text"]
                        and len(msg["text"]) > len(post_text)
                    ):
                        post_text = msg["text"]

                    sub = obj.get("all_subattachments")
                    if (
                        isinstance(sub, dict)
                        and isinstance(sub.get("count"), int)
                        and sub["count"] > (album_photo_count or 0)
                    ):
                        nodes = sub.get("nodes") or []
                        if any(
                            "1482058637433153" in (n.get("url") or "")
                            for n in nodes
                            if isinstance(n, dict)
                        ):
                            album_photo_count = sub["count"]

                    for k, v in obj.items():
                        if isinstance(v, str) and "alexengsyn.com/mltq-swq-l-ml-lhndsy" in v:
                            m = re.search(r"https?://(?:www\.)?alexengsyn\.com/[^\s\"'\\]+", v)
                            if m and not portal_url:
                                portal_url = m.group(0)
                        else:
                            walk(v)
                elif isinstance(obj, list):
                    for item in obj:
                        walk(item)

            walk(data)

    if not portal_url:
        portal_url = BASE_PORTAL_URL + DEFAULT_FORUM_PATH

    print(
        f"    -> Post author: {og_title} | Album photos: {album_photo_count} "
        f"| Discovered portal: {portal_url}"
    )
    return {
        "fb_post_url": url,
        "page_title": title,
        "author": og_title,
        "post_preview": og_desc,
        "post_text": post_text,
        "album_photo_count": album_photo_count,
        "portal_url": portal_url,
    }


def discover_companies_directory(portal_url: str) -> list[dict[str, str]]:
    """
    Uses Scrapling to follow the forum portal to the participating companies
    directory and extracts each company's slug, label, and partner tier.
    """
    print(f"[2/4] Fetching job fair portal with Scrapling: {portal_url}")
    portal_page = Fetcher.get(portal_url, stealthy_headers=True)

    companies_path = DEFAULT_COMPANIES_PATH
    for a in portal_page.css("main a"):
        href = (a.attrib.get("href") or "").strip()
        txt = clean_whitespace(" ".join(a.css("::text").getall()))
        if "الشركات المشاركة" in txt and href.startswith("/"):
            companies_path = href
            break

    companies_url = BASE_PORTAL_URL + companies_path
    print(f"    -> Fetching companies directory: {companies_url}")
    dir_page = Fetcher.get(companies_url, stealthy_headers=True)
    main = dir_page.css("main")[0] if dir_page.css("main") else dir_page

    current_tier = "Participating"
    companies_by_slug: dict[str, dict[str, str]] = {}
    order: list[str] = []

    for el in main.css("img, a"):
        if el.tag == "img":
            src = el.attrib.get("src") or ""
            for marker, tier_name in TIER_BANNER_MARKERS.items():
                if marker in src:
                    current_tier = tier_name
                    break
        elif el.tag == "a":
            href = (el.attrib.get("href") or "").strip()
            label = clean_whitespace(" ".join(el.css("::text").getall()))
            if not href.startswith("/") or href in ("/", "#"):
                continue
            if href not in companies_by_slug:
                companies_by_slug[href] = {
                    "slug": href,
                    "url": BASE_PORTAL_URL + href,
                    "list_label": label,
                    "partner_tier": current_tier,
                }
                order.append(href)
            elif not companies_by_slug[href]["list_label"] and label:
                companies_by_slug[href]["list_label"] = label

    entries = [companies_by_slug[s] for s in order]
    print(f"    -> Discovered {len(entries)} participating companies")
    return entries


def parse_position_entry(raw_line: str, department: str | None = None) -> dict[str, Any]:
    """Parses a raw position line into clean title, experience, shortlisted, internship flags."""
    raw = clean_whitespace(raw_line)
    text = raw

    # Strip leading numbering / bullets like "1-", "10-", "11.", "-"
    text = re.sub(r"^\d+\s*[-.)]\s*", "", text)
    text = re.sub(r"^[-•*]\s*", "", text).strip()

    # Balance unmatched opening parenthesis at end (e.g., "( Electrical Engineering")
    if text.count("(") > text.count(")"):
        text = text + ")"

    # Detect & strip Shortlisted marker
    is_shortlisted = bool(SHORTLISTED_RE.search(text))
    text = SHORTLISTED_RE.sub("", text).strip()
    text = re.sub(r"[-–—\s]+$", "", text).strip()

    # Detect internship
    is_internship = "internship" in text.lower()

    # Extract experience string if present in parentheses
    experience = None
    exp_match = EXPERIENCE_PAREN_RE.search(text)
    if exp_match:
        experience = clean_whitespace(exp_match.group(1))
        # Fix minor typo "experien" -> "experience"
        experience = re.sub(r"\bexperien$", "experience", experience, flags=re.IGNORECASE)
        # Remove the experience parenthetical from the title unless it's the only qualifier on an internship
        if not is_internship or "fresh graduate" not in experience.lower():
            before = text[: exp_match.start()].strip()
            after = text[exp_match.end() :].strip()
            combined = f"{before} {after}".strip()
            combined = re.sub(r"\s*[-–—]\s*$", "", combined).strip()
            combined = re.sub(r"\s*[-–—]\s*[-–—]\s*", " - ", combined).strip()
            if combined:
                text = combined
    elif re.search(r"\bFresh\b$", text):
        experience = "Fresh Graduate"
        text = re.sub(r"\s*\bFresh\b$", "", text).strip()

    # Clean stray dashes / double spaces / typos in title
    title = re.sub(r"\s*[-–—]\s*$", "", text).strip()
    title = re.sub(r"\s*\(\s*\)\s*", " ", title).strip()
    title = re.sub(r"\(\s+", "(", title)
    title = re.sub(r"\s+\)", ")", title)
    title = clean_whitespace(title)

    for pattern, repl in TITLE_TYPO_FIXES:
        title = re.sub(pattern, repl, title)

    return {
        "title": title,
        "experience": experience,
        "department": department,
        "is_shortlisted": is_shortlisted,
        "is_internship": is_internship,
        "raw_text": raw,
    }


def scrape_company_page(entry: dict[str, str]) -> dict[str, Any]:
    """Scrapes an individual company page with Scrapling and extracts its info & positions."""
    resp = Fetcher.get(entry["url"], stealthy_headers=True)
    main = resp.css("main")[0] if resp.css("main") else resp

    blocks: list[tuple[str, str]] = []
    for node in main.css("h1, h2, h3, h4, h5, h6, p, li"):
        if node.tag == "p" and node.parent and node.parent.tag == "li":
            continue
        txt = clean_whitespace(" ".join(node.css("::text").getall()))
        if not txt:
            continue
        # Stop at the first "اعرف المزيد" CTA (avoids leftover template footers)
        if txt == "اعرف المزيد":
            break
        blocks.append((node.tag, txt))

    page_title = (resp.css("title::text").get() or "").split("|")[0].strip()

    # First block is typically the company name on its dedicated page
    heading_name = blocks[0][1].rstrip(":").strip() if blocks else ""

    # Resolve canonical name: fix known directory label copy-paste bug on /lshms-llmqwlt-1
    list_label = entry["list_label"]
    if entry["slug"] == "/lshms-llmqwlt-1":
        canonical_name = heading_name or page_title or "شركة الشمس للمقاولات والأعمال الهندسية"
    else:
        canonical_name = list_label or heading_name or page_title

    # Split blocks into description vs positions
    desc_lines: list[str] = []
    pos_lines: list[str] = []
    in_positions = False

    for idx, (tag, txt) in enumerate(blocks):
        if idx == 0:
            # Skip heading line from description if it just repeats company name
            continue

        # Detect the positions section header (e.g. "الوظائف التي توفرها الشركة..." or "الوظائف المتاحة...")
        if not in_positions and "الوظائف" in txt and (":" in txt or txt.endswith("المتاحة")):
            in_positions = True
            # Handle inline position placed on the same paragraph right after ":"
            # e.g., RUBYRED: "... خلال الملتقى: 1- Planning Engineer (2–4 years of experience)"
            parts = txt.split(":", 1)
            if len(parts) == 2 and parts[1].strip():
                pos_lines.append(parts[1].strip())
            continue

        # Handle company pages without an explicit "الوظائف" header (e.g. شركة الصرف الصحي)
        if not in_positions and re.match(r"^\d+\s*[-.)]\s*(?:Internship|[A-Za-z])", txt):
            in_positions = True
            pos_lines.append(txt)
            continue

        if in_positions:
            pos_lines.append(txt)
        else:
            desc_lines.append(txt)

    # Parse positions (with department subheader tracking for Rowad)
    positions: list[dict[str, Any]] = []
    seen_keys: set[tuple[str, str | None, str | None]] = set()
    current_dept: str | None = None

    for raw_line in pos_lines:
        stripped_num = re.sub(r"^\d+\s*[-.)]\s*", "", raw_line).strip()
        dept_key = clean_whitespace(stripped_num).lower()
        if entry["slug"] == "/rwd" and dept_key in ROWAD_DEPARTMENT_HEADERS:
            current_dept = ROWAD_DEPARTMENT_HEADERS[dept_key]
            continue

        parsed = parse_position_entry(raw_line, department=current_dept)
        if not parsed["title"]:
            continue

        # Deduplicate exact duplicates within the same company + department
        dedup_key = (
            parsed["title"].lower(),
            (parsed["experience"] or "").lower(),
            (parsed["department"] or "").lower(),
        )
        if dedup_key in seen_keys:
            continue
        seen_keys.add(dedup_key)
        positions.append(parsed)

    return {
        "name": canonical_name,
        "page_heading": heading_name,
        "list_label": list_label,
        "partner_tier": entry["partner_tier"],
        "description": "\n".join(desc_lines).strip(),
        "source_url": entry["url"],
        "positions": positions,
    }


def build_database(fb_meta: dict[str, Any], companies: list[dict[str, Any]]) -> None:
    """Writes all scraped data into a clean SQLite database plus JSON and CSV exports."""
    print(f"[4/4] Building SQLite database at {DB_PATH}")
    if DB_PATH.exists():
        DB_PATH.unlink()

    conn = sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA foreign_keys = ON;")

    conn.executescript(
        """
        CREATE TABLE scrape_metadata (
            key TEXT PRIMARY KEY,
            value TEXT
        );

        CREATE TABLE companies (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            page_heading TEXT,
            list_label TEXT,
            partner_tier TEXT NOT NULL,
            description TEXT,
            source_url TEXT UNIQUE NOT NULL,
            positions_count INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE positions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            company_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            experience TEXT,
            department TEXT,
            is_shortlisted INTEGER NOT NULL DEFAULT 0,
            is_internship INTEGER NOT NULL DEFAULT 0,
            raw_text TEXT NOT NULL,
            FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
        );

        CREATE INDEX idx_positions_company_id ON positions(company_id);
        CREATE INDEX idx_positions_title ON positions(title);
        CREATE INDEX idx_companies_tier ON companies(partner_tier);

        CREATE VIEW company_positions_view AS
        SELECT
            c.id AS company_id,
            c.name AS company_name,
            c.partner_tier,
            p.id AS position_id,
            p.title AS position_title,
            p.experience,
            p.department,
            p.is_shortlisted,
            p.is_internship,
            p.raw_text,
            c.source_url
        FROM companies c
        JOIN positions p ON p.company_id = c.id;
        """
    )

    meta_rows = [
        ("fb_post_url", fb_meta["fb_post_url"]),
        ("fb_author", fb_meta["author"]),
        ("fb_album_photo_count", str(fb_meta["album_photo_count"] or "")),
        ("syndicate_portal_url", fb_meta["portal_url"]),
        ("scraped_at_utc", datetime.now(timezone.utc).isoformat()),
        ("scraper_library", "Scrapling"),
    ]
    conn.executemany("INSERT INTO scrape_metadata (key, value) VALUES (?, ?)", meta_rows)

    total_positions = 0
    for comp in companies:
        cur = conn.execute(
            """
            INSERT INTO companies
                (name, page_heading, list_label, partner_tier, description, source_url, positions_count)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                comp["name"],
                comp["page_heading"],
                comp["list_label"],
                comp["partner_tier"],
                comp["description"],
                comp["source_url"],
                len(comp["positions"]),
            ),
        )
        company_id = cur.lastrowid
        for pos in comp["positions"]:
            conn.execute(
                """
                INSERT INTO positions
                    (company_id, title, experience, department, is_shortlisted, is_internship, raw_text)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    company_id,
                    pos["title"],
                    pos["experience"],
                    pos["department"],
                    1 if pos["is_shortlisted"] else 0,
                    1 if pos["is_internship"] else 0,
                    pos["raw_text"],
                ),
            )
            total_positions += 1

    conn.commit()
    conn.close()

    # Export JSON
    export_payload = {
        "metadata": dict(meta_rows),
        "summary": {
            "total_companies": len(companies),
            "total_positions": total_positions,
        },
        "companies": companies,
    }
    JSON_PATH.write_text(
        json.dumps(export_payload, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    # Export CSV (UTF-8 with BOM so Arabic renders properly in Excel)
    with CSV_PATH.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(
            [
                "company_name",
                "partner_tier",
                "position_title",
                "experience",
                "department",
                "is_shortlisted",
                "is_internship",
                "raw_text",
                "source_url",
            ]
        )
        for comp in companies:
            for pos in comp["positions"]:
                writer.writerow(
                    [
                        comp["name"],
                        comp["partner_tier"],
                        pos["title"],
                        pos["experience"] or "",
                        pos["department"] or "",
                        "Yes" if pos["is_shortlisted"] else "No",
                        "Yes" if pos["is_internship"] else "No",
                        pos["raw_text"],
                        comp["source_url"],
                    ]
                )

    print(
        f"    -> Done! Stored {len(companies)} companies and {total_positions} positions "
        f"in {DB_PATH.name}, {JSON_PATH.name}, and {CSV_PATH.name}."
    )


def main() -> None:
    fb_meta = scrape_facebook_post(FB_POST_URL)
    directory = discover_companies_directory(fb_meta["portal_url"])

    print(f"[3/4] Scraping all {len(directory)} company pages with Scrapling...")
    companies: list[dict[str, Any]] = []
    for idx, entry in enumerate(directory, 1):
        comp = scrape_company_page(entry)
        companies.append(comp)
        print(
            f"    [{idx:2d}/{len(directory)}] {comp['name']} "
            f"({comp['partner_tier']}) -> {len(comp['positions'])} positions"
        )

    build_database(fb_meta, companies)


if __name__ == "__main__":
    main()
