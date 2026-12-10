"""
CV text extraction module using PyMuPDF (PDF text + page rendering),
RapidOCR ONNXRuntime (local OCR for scanned PDFs and CV images),
Pillow, and python-docx (Word CVs).
"""

from __future__ import annotations

import io
import re
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

_OCR_ENGINE = None


def _get_ocr():
    global _OCR_ENGINE
    if _OCR_ENGINE is None:
        from rapidocr_onnxruntime import RapidOCR

        _OCR_ENGINE = RapidOCR()
    return _OCR_ENGINE


def _ocr_pil_image(img: Image.Image) -> str:
    """Runs RapidOCR on a PIL Image and reconstructs lines in top-to-bottom reading order."""
    rgb = img.convert("RGB")
    arr = np.array(rgb)
    ocr = _get_ocr()
    result, _ = ocr(arr)
    if not result:
        return ""

    # Each item is [box_points, text, confidence]
    # Sort by vertical midpoint (y) then horizontal start (x) to preserve visual reading order
    items = []
    for box, text, conf in result:
        if not text or not str(text).strip():
            continue
        xs = [pt[0] for pt in box]
        ys = [pt[1] for pt in box]
        min_x = min(xs)
        mid_y = (min(ys) + max(ys)) / 2.0
        height = max(ys) - min(ys)
        items.append((mid_y, min_x, height, str(text).strip()))

    if not items:
        return ""

    items.sort(key=lambda it: (it[0], it[1]))

    # Group items that sit on the same visual row
    lines: list[list[tuple[float, float, float, str]]] = []
    for item in items:
        mid_y, min_x, height, _ = item
        if not lines:
            lines.append([item])
            continue
        last_line = lines[-1]
        avg_y = sum(x[0] for x in last_line) / len(last_line)
        avg_h = max(12.0, sum(x[2] for x in last_line) / len(last_line))
        if abs(mid_y - avg_y) <= avg_h * 0.55:
            last_line.append(item)
        else:
            lines.append([item])

    output_lines = []
    for line in lines:
        line.sort(key=lambda it: it[1])
        output_lines.append("  ".join(it[3] for it in line))

    return "\n".join(output_lines).strip()


def _clean_text(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def extract_cv_text(filename: str, raw_bytes: bytes) -> dict[str, Any]:
    """
    Extracts text from a CV file (PDF, PNG/JPG/WEBP image, DOCX, or TXT).
    Automatically falls back to RapidOCR on image-only / scanned PDF pages.
    """
    ext = Path(filename).suffix.lower()

    if ext == ".pdf":
        import pymupdf

        doc = pymupdf.open(stream=raw_bytes, filetype="pdf")
        page_texts: list[str] = []
        ocr_pages = 0
        total_pages = len(doc)

        for idx, page in enumerate(doc):
            embedded = (page.get_text("text") or "").strip()
            # If the page has almost no selectable text, treat as scanned/image PDF and run OCR
            if len(embedded) < 40:
                pix = page.get_pixmap(dpi=200)
                img = Image.open(io.BytesIO(pix.tobytes("png")))
                ocr_text = _ocr_pil_image(img)
                if ocr_text:
                    page_texts.append(ocr_text)
                    ocr_pages += 1
                elif embedded:
                    page_texts.append(embedded)
            else:
                page_texts.append(embedded)

        doc.close()
        combined = _clean_text("\n\n".join(page_texts))
        if ocr_pages == 0:
            method = "pdf_text"
        elif ocr_pages == total_pages:
            method = "pdf_ocr"
        else:
            method = "pdf_hybrid"

        return {
            "filename": filename,
            "method": method,
            "ocr_engine": "RapidOCR (ONNXRuntime) + PyMuPDF",
            "pages": total_pages,
            "ocr_pages": ocr_pages,
            "char_count": len(combined),
            "text": combined,
        }

    if ext in {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"}:
        img = Image.open(io.BytesIO(raw_bytes))
        text = _clean_text(_ocr_pil_image(img))
        return {
            "filename": filename,
            "method": "image_ocr",
            "ocr_engine": "RapidOCR (ONNXRuntime)",
            "pages": 1,
            "ocr_pages": 1,
            "char_count": len(text),
            "text": text,
        }

    if ext == ".docx":
        from docx import Document

        doc = Document(io.BytesIO(raw_bytes))
        parts: list[str] = []
        for p in doc.paragraphs:
            if p.text.strip():
                parts.append(p.text.strip())
        for table in doc.tables:
            for row in table.rows:
                row_vals = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                if row_vals:
                    parts.append(" | ".join(dict.fromkeys(row_vals)))
        text = _clean_text("\n".join(parts))
        return {
            "filename": filename,
            "method": "docx",
            "ocr_engine": "python-docx",
            "pages": 1,
            "ocr_pages": 0,
            "char_count": len(text),
            "text": text,
        }

    if ext in {".txt", ".md"}:
        text = _clean_text(raw_bytes.decode("utf-8", errors="replace"))
        return {
            "filename": filename,
            "method": "plain_text",
            "ocr_engine": "UTF-8 Text",
            "pages": 1,
            "ocr_pages": 0,
            "char_count": len(text),
            "text": text,
        }

    raise ValueError(
        f"Unsupported file format '{ext}'. Supported: PDF, PNG, JPG, WEBP, DOCX, TXT."
    )
