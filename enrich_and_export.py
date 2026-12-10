"""
Enriches jobs.db with normalized engineering field classifications and numeric
years-of-experience bounds (min_years, max_years, exp_specified), and exports
web/data.js for the Glassdoor-style bilingual job finder web page.
"""

from __future__ import annotations

import json
import re
import sqlite3
from collections import Counter
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent
DB_PATH = ROOT / "jobs.db"
WEB_DIR = ROOT / "web"
DATA_JS_PATH = WEB_DIR / "data.js"

FIELDS_CATALOG = [
    {"id": "civil", "ar": "مدني وإنشائي", "en": "Civil & Structural"},
    {"id": "architecture", "ar": "عمارة وتصميم داخلي", "en": "Architecture & Interior"},
    {"id": "electrical", "ar": "كهرباء وطاقة", "en": "Electrical & Power"},
    {"id": "mechanical", "ar": "ميكانيكا وميكاترونكس", "en": "Mechanical & MEP"},
    {"id": "production_industrial", "ar": "إنتاج وصناعية ونسيج", "en": "Production & Industrial"},
    {"id": "computer_it", "ar": "حاسبات واتصالات وAI", "en": "Computer, IT & AI"},
    {"id": "chemical_process", "ar": "كيمياء وعمليات", "en": "Chemical & Process"},
    {"id": "marine", "ar": "هندسة بحرية وموانئ", "en": "Marine & Offshore"},
    {"id": "hse_qaqc", "ar": "جودة وسلامة (QA/QC & HSE)", "en": "QA/QC & HSE"},
    {"id": "pm_commercial", "ar": "إدارة مشروعات ومبيعات ومشتريات", "en": "PM, Planning & Sales"},
]


def parse_experience_bounds(
    exp_str: str | None, is_internship: bool, title: str
) -> dict[str, Any]:
    """
    Parses an experience string into numeric bounds:
      - min_years: float | None
      - max_years: float | None (None means open upper bound, e.g. '3+ years' or 'Minimum 3')
      - exp_specified: bool
      - exp_kind: 'internship' | 'fresh' | 'range' | 'min' | 'unspecified'
    """
    if is_internship and (not exp_str or "fresh" in exp_str.lower()):
        max_y = 2 if (exp_str and "junior" in exp_str.lower()) else (1 if exp_str else 0)
        return {
            "min_years": 0,
            "max_years": max_y,
            "exp_specified": True,
            "exp_kind": "internship",
        }

    if not exp_str:
        # Check if title explicitly says Fresh
        if re.search(r"\bfresh\b", title, re.IGNORECASE):
            return {
                "min_years": 0,
                "max_years": 1,
                "exp_specified": True,
                "exp_kind": "fresh",
            }
        return {
            "min_years": None,
            "max_years": None,
            "exp_specified": False,
            "exp_kind": "unspecified",
        }

    s = exp_str.strip()
    sl = s.lower()

    if "internship" in sl and "fresh" in sl:
        return {
            "min_years": 0,
            "max_years": 1,
            "exp_specified": True,
            "exp_kind": "internship",
        }

    if "fresh" in sl:
        # e.g. "Fresh Graduate", "Fresh graduates welcome", "Fresh Graduates and Junior Engineers"
        max_y = 2 if "junior" in sl else 1
        return {
            "min_years": 0,
            "max_years": max_y,
            "exp_specified": True,
            "exp_kind": "fresh",
        }

    # "6 months - 1 year of experience"
    if "month" in sl:
        nums = [int(x) for x in re.findall(r"\d+", sl)]
        max_y = nums[-1] if len(nums) >= 2 else 1
        return {
            "min_years": 0,
            "max_years": max_y,
            "exp_specified": True,
            "exp_kind": "range",
        }

    # Range: e.g. "2–15", "1 - 3", "5 to 15", "4 - 9+"
    range_m = re.search(r"(\d+)\s*(?:[-–—]|to)\s*(\d+)(\+?)", sl)
    if range_m:
        low = int(range_m.group(1))
        high = int(range_m.group(2))
        has_plus = bool(range_m.group(3))
        return {
            "min_years": low,
            "max_years": None if has_plus else high,
            "exp_specified": True,
            "exp_kind": "min" if has_plus else "range",
        }

    # Minimum / plus / single number: e.g. "Minimum 3 years", "5+ years", "+2 years", "3 years"
    num_m = re.search(r"(\d+)", sl)
    if num_m:
        val = int(num_m.group(1))
        return {
            "min_years": val,
            "max_years": None,
            "exp_specified": True,
            "exp_kind": "min",
        }

    return {
        "min_years": None,
        "max_years": None,
        "exp_specified": False,
        "exp_kind": "unspecified",
    }


def classify_fields(
    title: str, department: str | None, company_name: str, company_desc: str
) -> list[str]:
    """Classifies a position into one or more engineering field IDs."""
    t = f"{title} {department or ''}".lower()
    fields: list[str] = []

    def has(*patterns: str) -> bool:
        return any(re.search(p, t, re.IGNORECASE) for p in patterns)

    # 1. Civil & Structural
    if has(
        r"\bcivil\b",
        r"\bstructur",
        r"(?<!it\s)\binfra",
        r"\broads?\b",
        r"\bsewage\b",
        r"\bconcrete\b",
        r"\bfoundations?\b",
        r"\bformwork\b",
        r"\bsteel\s+(?:structure|detail|workshop|fabrication)\b",
        r"\bsteel\s+detailer\b",
        r"\bdetailer\s+engineer\b",
        r"\bpeb\b",
        r"\bmaterials?\s*&\s*testing\b",
        r"\bconstruction\b",
        r"\bexecution\b",
        r"\bfinishing\b",
        r"\bqs\b",
        r"\bquantity\s+survey",
        r"\bpayment\s+applications\b",
    ):
        fields.append("civil")

    # 2. Architecture & Interior
    if has(
        r"\barch\b",
        r"\barchitect",
        r"\binterior\b",
        r"\bdecor\b",
        r"\bfinishing\b",
    ):
        fields.append("architecture")

    # 3. Electrical & Power
    if has(
        r"\belectr",
        r"\belec\.?\b",
        r"\bpower\b",
        r"\bsolar\b",
        r"\bmedium\s+voltage\b",
        r"\bprotection\s+control\b",
        r"\bscada\b",
        r"\belv\b",
        r"\blow\s+current\b",
        r"\bfire\s+alarm\b",
        r"\bmep\b",
        r"\belectromechanical\b",
        r"\bcontrol\s+engineer\b",
    ):
        fields.append("electrical")

    # 4. Mechanical & MEP
    if has(
        r"\bmech",
        r"\bmep\b",
        r"\bhvac\b",
        r"\bplumbing\b",
        r"\bfire\s*fighting\b",
        r"\bpiping\b",
        r"\bheavy\s+(?:equipment|trucks)\b",
        r"\breefer\b",
        r"\bcnc\b",
        r"\bsheet\s+metal\b",
        r"\bmechatronics\b",
        r"\belectromechanical\b",
        r"\bpressure\s+reduction\b",
        r"\bmaintenance\b",
        r"\bplant\s+engineer\b",
        r"\bcalibration\b",
        r"\brope\s+access\b",
        r"\breliability\b",
        r"\bsteel\s+(?:fabrication|workshop)\b",
        r"\bworkshop\b",
        r"\bfacility\b",
    ):
        fields.append("mechanical")

    # 5. Production, Industrial & Textile
    if has(
        r"\bproduction\b",
        r"\bindustrial\b",
        r"\bie\s+executive\b",
        r"\btextile\b",
        r"\bfabrics?\b",
        r"\bsupply\s+chain\b",
        r"\blogistics\b",
        r"\bfactory\s+manager\b",
        r"\bpainting\b",
        r"\bpre\s*-\s*fabrication\b",
        r"\bmaterial\s+engineer\b",
        r"\bmaterial\s*&\s*cost\b",
    ):
        fields.append("production_industrial")

    # 6. Computer, IT, Telecom & AI
    if has(
        r"\bai\b",
        r"\bllm\b",
        r"\bagentic\b",
        r"\bsoftware\b",
        r"\bcybersecurity\b",
        r"\bsoc\b",
        r"\bpenetration\s+testing\b",
        r"\bnetwork\b",
        r"\bsystems?\s+engineer\b",
        r"\bit\b",
        r"\bict\b",
        r"\bcomputer\b",
        r"\bcommunications?\b",
        r"\belectronics?\b",
        r"\binformation\s+technology\b",
        r"\bstructured\s+cabling\b",
        r"\bautomation\b",
        r"\binstrument",
        r"\btechnical\s+support\b",
        r"\bscada\b",
    ):
        fields.append("computer_it")

    # 7. Chemical & Process
    if has(
        r"\bchem",
        r"\bprocess\b",
        r"\blab\s+engineer\b",
        r"\br&d\b",
        r"\brdc\b",
    ):
        fields.append("chemical_process")

    # 8. Marine & Offshore
    if has(r"\bmarine\b", r"\brov\b", r"\boffshore\b"):
        fields.append("marine")

    # 9. QA/QC & HSE
    if has(
        r"\bqa/?qc\b",
        r"\bq\.?c\.?\b",
        r"\bquality\b",
        r"\bhse\b",
        r"\bsafety\b",
        r"\benvironment\b",
        r"\binspection\b",
    ):
        fields.append("hse_qaqc")

    # 10. PM, Planning, Procurement & Sales
    if has(
        r"\bproject\s+manag",
        r"\bprojects?\s+director\b",
        r"\bproject\s+engineer\b",
        r"\bconstruction\s+manager\b",
        r"\bsite\s+manager\b",
        r"\bengineering\s+manager\b",
        r"\bengineering\s+coordinators?\b",
        r"\bplanning\b",
        r"\bprogress\b",
        r"\bcost\s+control\b",
        r"\bcontracts?\b",
        r"\bclaims?\b",
        r"\bcommercial\b",
        r"\bqs\b",
        r"\bquantity\s+survey",
        r"\btender",
        r"\bestimat",
        r"\bpricing\b",
        r"\bprocurement\b",
        r"\bpurchas",
        r"\bsales\b",
        r"\bpre-?sales\b",
        r"\bbusiness\s+development\b",
        r"\bcommissioning\s+manager\b",
        r"\boperations?\s+engineer\b",
    ):
        fields.append("pm_commercial")

    # Fallback inference for generic roles (e.g. "Site Engineer", "Technical Office Engineer", "Design Engineer", "BIM Engineer", "Internship For Students")
    if not fields:
        ctx = f"{company_name} {company_desc}".lower()
        if has(r"\bsite\b", r"\btechnical\s+office\b", r"\bbim\b", r"\bsection\s+engineer\b"):
            # Construction/contracting companies -> civil (plus electrical/mechanical if MEP/power)
            if any(k in ctx for k in ["solar", "طاقة شمسية", "electrical", "كهرب"]):
                fields.append("electrical")
            if any(k in ctx for k in ["steel", "حديد", "معدن"]):
                fields.append("civil")
                fields.append("mechanical")
            if not fields:
                fields.append("civil")
        elif has(r"\bdesign\s+engineer\b"):
            if any(k in ctx for k in ["furniture", "decor", "أثاث", "ديكور"]):
                fields.append("architecture")
            elif any(k in ctx for k in ["gas", "caterpillar", "equipment", "power"]):
                fields.append("mechanical")
            else:
                fields.append("civil")
        elif has(r"\binternship\b"):
            # General internship without specific discipline -> infer from company or mark multi-discipline
            if any(k in ctx for k in ["صرف صحي", "مقاولات", "contracting", "developments", "عروبة"]):
                fields.extend(["civil", "electrical", "mechanical"])
            elif any(k in ctx for k in ["hr", "finance"]):
                fields.append("pm_commercial")
            else:
                fields.extend(["civil", "electrical", "mechanical"])
        elif has(r"\bhr\b", r"\bfinance\b"):
            fields.append("pm_commercial")
        else:
            fields.append("civil")

    # Deduplicate preserving order
    return list(dict.fromkeys(fields))


def main() -> None:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row

    # Ensure enrichment columns exist in SQLite positions table
    existing_cols = {
        r["name"] for r in conn.execute("PRAGMA table_info(positions)").fetchall()
    }
    for col_name, col_type in [
        ("fields_json", "TEXT"),
        ("min_years", "REAL"),
        ("max_years", "REAL"),
        ("exp_specified", "INTEGER DEFAULT 0"),
        ("exp_kind", "TEXT"),
    ]:
        if col_name not in existing_cols:
            conn.execute(f"ALTER TABLE positions ADD COLUMN {col_name} {col_type}")

    companies_rows = conn.execute("SELECT * FROM companies ORDER BY id").fetchall()
    companies_by_id = {r["id"]: dict(r) for r in companies_rows}

    positions_rows = conn.execute("SELECT * FROM positions ORDER BY company_id, id").fetchall()

    enriched_positions = []
    field_counts: Counter[str] = Counter()
    exp_kind_counts: Counter[str] = Counter()

    for row in positions_rows:
        p = dict(row)
        comp = companies_by_id[p["company_id"]]
        fields = classify_fields(
            p["title"], p["department"], comp["name"], comp["description"] or ""
        )
        exp_info = parse_experience_bounds(
            p["experience"], bool(p["is_internship"]), p["title"]
        )

        conn.execute(
            """
            UPDATE positions
            SET fields_json = ?, min_years = ?, max_years = ?, exp_specified = ?, exp_kind = ?
            WHERE id = ?
            """,
            (
                json.dumps(fields),
                exp_info["min_years"],
                exp_info["max_years"],
                1 if exp_info["exp_specified"] else 0,
                exp_info["exp_kind"],
                p["id"],
            ),
        )

        for fid in fields:
            field_counts[fid] += 1
        exp_kind_counts[exp_info["exp_kind"]] += 1

        enriched_positions.append(
            {
                "id": p["id"],
                "company_id": p["company_id"],
                "title": p["title"],
                "experience": p["experience"],
                "department": p["department"],
                "is_shortlisted": bool(p["is_shortlisted"]),
                "is_internship": bool(p["is_internship"]),
                "raw_text": p["raw_text"],
                "fields": fields,
                "min_years": exp_info["min_years"],
                "max_years": exp_info["max_years"],
                "exp_specified": exp_info["exp_specified"],
                "exp_kind": exp_info["exp_kind"],
            }
        )

    conn.commit()

    meta = dict(conn.execute("SELECT key, value FROM scrape_metadata").fetchall())
    conn.close()

    # Build clean frontend payload
    web_companies = [
        {
            "id": c["id"],
            "name": c["name"],
            "page_heading": c["page_heading"],
            "partner_tier": c["partner_tier"],
            "description": c["description"] or "",
            "source_url": c["source_url"],
            "positions_count": c["positions_count"],
            "logo_path": c.get("logo_path") or "",
        }
        for c in companies_by_id.values()
    ]

    payload = {
        "metadata": meta,
        "fields": FIELDS_CATALOG,
        "companies": web_companies,
        "positions": enriched_positions,
    }

    WEB_DIR.mkdir(parents=True, exist_ok=True)
    DATA_JS_PATH.write_text(
        "window.JOB_FAIR_DATA = " + json.dumps(payload, ensure_ascii=False) + ";\n",
        encoding="utf-8",
    )

    print(f"Enriched {len(enriched_positions)} positions across {len(web_companies)} companies.")
    print("Field distribution:")
    for f in FIELDS_CATALOG:
        print(f"  - {f['id']:22s} ({f['en']}): {field_counts[f['id']]}")
    print("Experience kinds:", dict(exp_kind_counts))
    print(f"Wrote {DATA_JS_PATH} ({DATA_JS_PATH.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
