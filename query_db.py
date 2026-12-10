"""
Simple CLI helper to inspect and search jobs.db.

Examples:
    python query_db.py --summary
    python query_db.py --list-companies
    python query_db.py --company "KAHRABA"
    python query_db.py --search "Electrical"
    python query_db.py --internships
"""

from __future__ import annotations

import argparse
import sqlite3
import sys
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "jobs.db"


def get_conn() -> sqlite3.Connection:
    if not DB_PATH.exists():
        print(f"Database not found at {DB_PATH}. Run scraper.py first.", file=sys.stderr)
        sys.exit(1)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def print_summary(conn: sqlite3.Connection) -> None:
    meta = dict(conn.execute("SELECT key, value FROM scrape_metadata").fetchall())
    total_companies = conn.execute("SELECT COUNT(*) FROM companies").fetchone()[0]
    total_positions = conn.execute("SELECT COUNT(*) FROM positions").fetchone()[0]
    total_internships = conn.execute(
        "SELECT COUNT(*) FROM positions WHERE is_internship = 1"
    ).fetchone()[0]
    total_shortlisted = conn.execute(
        "SELECT COUNT(*) FROM positions WHERE is_shortlisted = 1"
    ).fetchone()[0]

    print("=== Database Summary ===")
    print(f"Source FB Post : {meta.get('fb_post_url')}")
    print(f"Page Author    : {meta.get('fb_author')}")
    print(f"Syndicate URL  : {meta.get('syndicate_portal_url')}")
    print(f"Scraped At     : {meta.get('scraped_at_utc')}")
    print(f"Companies      : {total_companies}")
    print(f"Total Positions: {total_positions} ({total_internships} internships, {total_shortlisted} shortlisted)")

    print("\nBy Partner Tier:")
    for row in conn.execute(
        """
        SELECT partner_tier, COUNT(*) AS company_cnt, SUM(positions_count) AS pos_cnt
        FROM companies
        GROUP BY partner_tier
        ORDER BY CASE partner_tier WHEN 'Platinum' THEN 1 WHEN 'Gold' THEN 2 WHEN 'Silver' THEN 3 ELSE 4 END
        """
    ):
        print(f"  - {row['partner_tier']:10s}: {row['company_cnt']:2d} companies, {row['pos_cnt']:3d} positions")


def list_companies(conn: sqlite3.Connection, tier: str | None = None) -> None:
    sql = "SELECT id, name, partner_tier, positions_count FROM companies"
    params: list[str] = []
    if tier:
        sql += " WHERE LOWER(partner_tier) = LOWER(?)"
        params.append(tier)
    sql += " ORDER BY id"

    rows = conn.execute(sql, params).fetchall()
    for r in rows:
        print(f"[{r['id']:2d}] ({r['partner_tier']:8s}) {r['name']} — {r['positions_count']} positions")


def show_company(conn: sqlite3.Connection, query: str) -> None:
    companies = conn.execute(
        """
        SELECT * FROM companies
        WHERE LOWER(name) LIKE LOWER(?) OR LOWER(page_heading) LIKE LOWER(?)
        ORDER BY id
        """,
        (f"%{query}%", f"%{query}%"),
    ).fetchall()

    if not companies:
        print(f"No company matched '{query}'.")
        return

    for c in companies:
        print(f"\n=== {c['name']} ({c['partner_tier']} Partner) ===")
        print(f"URL: {c['source_url']}")
        positions = conn.execute(
            "SELECT * FROM positions WHERE company_id = ? ORDER BY id",
            (c["id"],),
        ).fetchall()
        for i, p in enumerate(positions, 1):
            extras = []
            if p["experience"]:
                extras.append(p["experience"])
            if p["department"]:
                extras.append(f"Dept: {p['department']}")
            if p["is_shortlisted"]:
                extras.append("Shortlisted")
            if p["is_internship"]:
                extras.append("Internship")
            suffix = f"  [{' | '.join(extras)}]" if extras else ""
            print(f"  {i:2d}. {p['title']}{suffix}")


def search_positions(conn: sqlite3.Connection, keyword: str, internships_only: bool = False) -> None:
    sql = """
        SELECT company_name, partner_tier, position_title, experience, department, is_shortlisted, is_internship
        FROM company_positions_view
        WHERE 1=1
    """
    params: list[str] = []
    if keyword:
        sql += " AND (LOWER(position_title) LIKE LOWER(?) OR LOWER(raw_text) LIKE LOWER(?))"
        params.extend([f"%{keyword}%", f"%{keyword}%"])
    if internships_only:
        sql += " AND is_internship = 1"
    sql += " ORDER BY company_id, position_id"

    rows = conn.execute(sql, params).fetchall()
    print(f"Found {len(rows)} matching positions:")
    for r in rows:
        exp = f" ({r['experience']})" if r["experience"] else ""
        tags = []
        if r["department"]:
            tags.append(r["department"])
        if r["is_shortlisted"]:
            tags.append("Shortlisted")
        tag_str = f" [{', '.join(tags)}]" if tags else ""
        print(f"  - [{r['company_name']}] {r['position_title']}{exp}{tag_str}")


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    parser = argparse.ArgumentParser(description="Query the scraped engineering job fair database.")
    parser.add_argument("--summary", action="store_true", help="Show database summary statistics")
    parser.add_argument("--list-companies", action="store_true", help="List all companies and position counts")
    parser.add_argument("--tier", help="Filter --list-companies by partner tier (Platinum, Gold, Silver)")
    parser.add_argument("--company", help="Show all positions for companies matching this name")
    parser.add_argument("--search", help="Search positions by keyword (e.g. 'Electrical', 'BIM', 'Civil')")
    parser.add_argument("--internships", action="store_true", help="List all student/graduate internships")
    args = parser.parse_args()

    conn = get_conn()
    try:
        if args.company:
            show_company(conn, args.company)
        elif args.search:
            search_positions(conn, args.search, internships_only=args.internships)
        elif args.internships:
            search_positions(conn, "", internships_only=True)
        elif args.list_companies:
            list_companies(conn, tier=args.tier)
        else:
            print_summary(conn)
    finally:
        conn.close()


if __name__ == "__main__":
    main()
