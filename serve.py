r"""
Local HTTP + JSON API server for the Engineering Job Fair web app.
Serves d:\superme\fb-jobs-scraper\web on http://127.0.0.1:8765 and provides:
  - GET  /api/health      -> server & OCR readiness status
  - POST /api/extract-cv  -> extracts text from uploaded PDF/image/DOCX CV via local OCR
  - POST /api/tailor-cv   -> calls Google Gemini API (using user's API key) for tailored CV advice
"""

from __future__ import annotations

import base64
import http.server
import json
import socketserver
import traceback
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

from cv_ocr import extract_cv_text

PORT = 8765
WEB_DIR = Path(__file__).resolve().parent / "web"
MAX_BODY_BYTES = 18 * 1024 * 1024  # 18 MB (handles up to ~12 MB base64 CV uploads)

ALLOWED_GEMINI_MODELS = {
    "gemini-2.5-flash",
    "gemini-2.5-pro",
    "gemini-2.0-flash",
    "gemini-2.5-flash-lite",
}

GEMINI_RESPONSE_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "fit_score": {
            "type": "INTEGER",
            "description": "Overall CV-to-position match score from 0 to 100.",
        },
        "fit_verdict": {
            "type": "STRING",
            "description": "Short 3-6 word verdict label.",
        },
        "overall_summary": {
            "type": "STRING",
            "description": "2-3 sentence honest evaluation of how well the candidate's CV fits this position and company.",
        },
        "overall_suggestions": {
            "type": "ARRAY",
            "items": {"type": "STRING"},
            "description": "4 to 6 concrete overall strategic recommendations to make this CV fit the target role.",
        },
        "sections": {
            "type": "ARRAY",
            "description": "Specific section-by-section improvements: summary, experience, skills, education, projects_or_ats.",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "section_key": {
                        "type": "STRING",
                        "description": "One of: summary, experience, skills, education, ats",
                    },
                    "section_title": {
                        "type": "STRING",
                        "description": "Display heading of the CV section in the requested output language.",
                    },
                    "status": {
                        "type": "STRING",
                        "description": "One of: strong, needs_update, missing",
                    },
                    "what_is_missing": {
                        "type": "STRING",
                        "description": "What is currently weak or missing in this candidate's CV for this specific section.",
                    },
                    "must_add": {
                        "type": "ARRAY",
                        "items": {"type": "STRING"},
                        "description": "3 to 5 very specific, actionable items the candidate must add to this section.",
                    },
                    "example_rewrite": {
                        "type": "STRING",
                        "description": "Concrete ready-to-use rewritten text or bullet points tailored to this candidate and target role.",
                    },
                },
                "required": [
                    "section_key",
                    "section_title",
                    "status",
                    "what_is_missing",
                    "must_add",
                    "example_rewrite",
                ],
            },
        },
        "ats_keywords_to_add": {
            "type": "ARRAY",
            "items": {"type": "STRING"},
            "description": "8 to 12 exact engineering keywords, tools, codes, or standards to weave into the CV.",
        },
        "fair_pitch_tip": {
            "type": "STRING",
            "description": "Short 2-3 sentence practical tip on what to highlight verbally at this company's job fair booth.",
        },
    },
    "required": [
        "fit_score",
        "fit_verdict",
        "overall_summary",
        "overall_suggestions",
        "sections",
        "ats_keywords_to_add",
        "fair_pitch_tip",
    ],
}


def call_gemini_cv_tailor(
    api_key: str,
    model: str,
    lang: str,
    cv_text: str,
    position: dict[str, Any],
    company: dict[str, Any],
) -> dict[str, Any]:
    """Calls Google Gemini API to generate structured overall + section-specific CV advice."""
    chosen_model = model if model in ALLOWED_GEMINI_MODELS else "gemini-2.5-flash"
    is_ar = lang == "ar"

    lang_instruction = (
        "Write ALL advice, headings, explanations, and verdict in clear, natural, professional Arabic "
        "(keeping standard English engineering terms, software names, job titles, and ready-to-paste English CV bullets where appropriate since engineering CVs in Egypt are usually written in English)."
        if is_ar
        else "Write ALL advice, headings, explanations, verdict, and example rewrites in crisp, professional English."
    )

    prompt = f"""You are a senior engineering recruitment advisor and ATS CV specialist helping an engineer prepare their CV for a specific opening at the 5th Alexandria Engineers Syndicate Job Fair (ملتقى سوق العمل الهندسي الخامس).

TARGET COMPANY:
- Company Name: {company.get('name', '')}
- Partner Tier: {company.get('partner_tier', '')}
- About Company: {company.get('description', 'N/A')}

TARGET POSITION:
- Job Title: {position.get('title', '')}
- Required Experience: {position.get('experience') or 'Not explicitly specified'}
- Department: {position.get('department') or 'N/A'}
- Fields: {', '.join(position.get('fields') or [])}
- Internship: {'Yes' if position.get('is_internship') else 'No'}
- Shortlisted Role: {'Yes' if position.get('is_shortlisted') else 'No'}

CANDIDATE'S EXTRACTED CV TEXT:
\"\"\"
{cv_text[:18000]}
\"\"\"

TASK:
Analyze the candidate's actual CV carefully against the exact target company and position above. Be specific, honest, practical, and reference real details from their CV (never invent fake employers or fake degrees; if something is missing, advise how to frame real projects/training or note what skills to highlight).

Provide:
1. `fit_score` (0-100) and `fit_verdict`.
2. `overall_summary` and `overall_suggestions` (4-6 high-impact overall recommendations).
3. `sections` — MUST include ALL 5 sections in order:
   - `summary`: Professional Summary / الملخص المهني (what to add + a tailored ready-to-use summary paragraph)
   - `experience`: Work Experience & Projects / الخبرات والمشاريع (exact details, deliverables, metrics, codes/standards to add + 2-3 tailored bullet rewrites)
   - `skills`: Technical Skills & Tools / المهارات التقنية والبرامج (specific software, standards, engineering skills to add/prioritize)
   - `education`: Education, Courses & Certifications / التعليم والدورات والشهادات (how to frame degree, graduation project, relevant courses/certs)
   - `ats`: Formatting & ATS Alignment / التنسيق والتوافق مع أنظمة الفرز (headline, file format, structure, quantification)
4. `ats_keywords_to_add` (8-12 exact high-value keywords/tools/standards relevant to this position & company).
5. `fair_pitch_tip` (a practical 2-3 sentence tip for speaking with this company's HR/technical interviewer at the job fair booth).

{lang_instruction}
"""

    endpoint = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{chosen_model}:generateContent"
    )
    payload = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.35,
            "responseMimeType": "application/json",
            "responseSchema": GEMINI_RESPONSE_SCHEMA,
        },
    }

    req = urllib.request.Request(
        endpoint,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": api_key.strip(),
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=75) as resp:
            raw_resp = resp.read().decode("utf-8")
    except urllib.error.HTTPError as e:
        err_body = ""
        try:
            err_body = e.read().decode("utf-8", errors="replace")
            err_json = json.loads(err_body)
            api_msg = err_json.get("error", {}).get("message") or err_body
        except Exception:
            api_msg = err_body or str(e)
        raise RuntimeError(f"Google API error ({e.code}): {api_msg}") from e
    except urllib.error.URLError as e:
        raise RuntimeError(f"Network error contacting Google Gemini API: {e.reason}") from e

    data = json.loads(raw_resp)
    candidates = data.get("candidates") or []
    if not candidates:
        raise RuntimeError("Google Gemini API returned no candidates. Please try again.")

    parts = (candidates[0].get("content") or {}).get("parts") or []
    text_out = "".join(p.get("text", "") for p in parts).strip()
    if not text_out:
        raise RuntimeError("Google Gemini API returned an empty response.")

    # Parse structured JSON output
    try:
        advice = json.loads(text_out)
    except json.JSONDecodeError:
        # Strip accidental markdown code fences if present
        cleaned = text_out.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.split("\n", 1)[-1].rsplit("```", 1)[0].strip()
        advice = json.loads(cleaned)

    return {
        "model": chosen_model,
        "advice": advice,
    }


class AppHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB_DIR), **kwargs)

    def end_headers(self):
        # Avoid stale cached JS/CSS during local iteration while allowing logos to cache cleanly
        if self.path.endswith((".html", ".js", ".css")) or self.path == "/":
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def _send_json(self, status_code: int, payload: dict[str, Any]) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def _read_json_body(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0:
            return {}
        if length > MAX_BODY_BYTES:
            raise ValueError("Uploaded file is too large (max ~12 MB).")
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def do_GET(self) -> None:
        if self.path == "/api/health":
            self._send_json(
                200,
                {
                    "ok": True,
                    "ocr_engine": "RapidOCR (ONNXRuntime) + PyMuPDF + python-docx",
                    "models": sorted(ALLOWED_GEMINI_MODELS),
                },
            )
            return
        super().do_GET()

    def do_POST(self) -> None:
        if self.path == "/api/extract-cv":
            try:
                body = self._read_json_body()
                filename = str(body.get("filename") or "cv.pdf").strip()
                file_b64 = str(body.get("file_base64") or "").strip()
                if not file_b64:
                    self._send_json(400, {"ok": False, "error": "No file data provided."})
                    return
                if "," in file_b64 and file_b64.startswith("data:"):
                    file_b64 = file_b64.split(",", 1)[1]
                raw_bytes = base64.b64decode(file_b64)
                extracted = extract_cv_text(filename, raw_bytes)
                if not extracted["text"]:
                    self._send_json(
                        422,
                        {
                            "ok": False,
                            "error": "Could not extract readable text from this file. Try a clearer PDF/image or paste your CV text.",
                        },
                    )
                    return
                self._send_json(200, {"ok": True, **extracted})
            except Exception as exc:
                self._send_json(400, {"ok": False, "error": str(exc)})
            return

        if self.path == "/api/tailor-cv":
            try:
                body = self._read_json_body()
                api_key = str(body.get("api_key") or "").strip()
                model = str(body.get("model") or "gemini-2.5-flash").strip()
                lang = "en" if body.get("lang") == "en" else "ar"
                cv_text = str(body.get("cv_text") or "").strip()
                position = body.get("position") or {}
                company = body.get("company") or {}

                if not api_key:
                    self._send_json(
                        400,
                        {"ok": False, "error": "Please enter your Google Gemini API key."},
                    )
                    return
                if len(cv_text) < 30:
                    self._send_json(
                        400,
                        {
                            "ok": False,
                            "error": "CV text is too short. Upload your CV file or paste its content first.",
                        },
                    )
                    return

                result = call_gemini_cv_tailor(
                    api_key=api_key,
                    model=model,
                    lang=lang,
                    cv_text=cv_text,
                    position=position,
                    company=company,
                )
                self._send_json(200, {"ok": True, **result})
            except Exception as exc:
                traceback.print_exc()
                self._send_json(502, {"ok": False, "error": str(exc)})
            return

        self._send_json(404, {"ok": False, "error": "Endpoint not found."})


class ReusableThreadingTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


def main() -> None:
    with ReusableThreadingTCPServer(("127.0.0.1", PORT), AppHandler) as httpd:
        print(f"Serving Engineering Job Fair web app & CV Tailor API at http://127.0.0.1:{PORT}")
        httpd.serve_forever()


if __name__ == "__main__":
    main()
