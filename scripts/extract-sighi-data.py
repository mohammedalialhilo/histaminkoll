#!/usr/bin/env python3
"""Extract the Swedish SIGHI table with coordinate-based PDF parsing.

The PDF is the only medical data source used by this script. Table boundaries,
rows and columns come from the ruled geometry detected by pdfplumber. No value
is inferred from medical knowledge.
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path
from typing import Any, Iterable

import pdfplumber

from sighi_public_dataset import build_frontend_dataset


PROJECT_ROOT = Path(__file__).resolve().parents[1]
PDF_RELATIVE_PATH = Path(
    "reference/SIGHI-FoodList_SV_Histamin_alphabetisch_inKategorien.pdf"
)
PDF_PATH = PROJECT_ROOT / PDF_RELATIVE_PATH
GENERATED_DATA_PATH = PROJECT_ROOT / "data/generated/sighi.sv.json"
FRONTEND_DATA_PATH = PROJECT_ROOT / "src/data/sighi.sv.json"
REVIEW_PATH = PROJECT_ROOT / "data/generated/extraction-review.json"
AUDIT_PATH = PROJECT_ROOT / "docs/DATA_AUDIT.md"

EXPECTED_PDF_SHA256 = (
    "ff3056b11b0f47af8f150d77f5dde5b14eecef11aab154e9f999fe95339745dd"
)
EXPECTED_PAGE_COUNT = 32
EXPECTED_DOCUMENT_DATE = "2024-08-29"
EXPECTED_EMPTY_TABLE_PAGES = [29, 30, 31, 32]

ALLOWED_RATINGS = {"0", "1", "2", "3", "?", "-"}
ALLOWED_SOURCE_MARKS = {
    "richInHistamine": {"", "H", "H!", "?"},
    "otherAmines": {"", "A", "?"},
    "liberator": {"", "L", "?"},
    "blocker": {"", "B", "?"},
}

TABLE_SETTINGS = {
    "vertical_strategy": "lines",
    "horizontal_strategy": "lines",
    "snap_tolerance": 3,
    "join_tolerance": 3,
    "edge_min_length": 3,
    "intersection_tolerance": 3,
    "text_tolerance": 3,
}

DASH_TRANSLATION = str.maketrans(
    {
        "‐": "-",
        "‑": "-",
        "‒": "-",
        "–": "-",
        "—": "-",
        "―": "-",
        "−": "-",
    }
)
PUNCTUATION_PATTERN = re.compile(r"[.,;:!?/\\()\[\]{}'\"“”‘’]")
E_NUMBER_PATTERN = re.compile(
    r"(?<![A-Za-z0-9])E\s*(\d{3,4})([A-Za-z]{0,3})(?![A-Za-z0-9])",
    re.IGNORECASE,
)
QUALIFIER_ONLY_ALIASES = {
    "all",
    "alla sorter",
    "azofärgämne",
    "färsk",
    "gammeldags",
    "hela",
    "heta sorter",
    "i kyldisk",
    "ljus mörk",
    "milda sorter",
    "naturlig",
    "natriumsalt",
    "ren",
    "torkad",
    "ung",
    "vit",
    "vällagrad",
}


class ExtractionError(RuntimeError):
    """Raised when the source no longer matches the audited PDF structure."""


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source_file:
        for block in iter(lambda: source_file.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def clean_multiline_cell(value: str | None) -> str:
    """Join visual line wraps while retaining the source wording and accents."""

    if not value:
        return ""

    lines = [re.sub(r"\s+", " ", line).strip() for line in value.splitlines()]
    lines = [line for line in lines if line]
    if not lines:
        return ""

    result = lines[0]
    for line in lines[1:]:
        if result.endswith("-") and not result.endswith(" -"):
            result += line
        else:
            result += f" {line}"
    return re.sub(r"\s+", " ", result).strip()


def normalize_search_term(value: str) -> str:
    """Normalize search text without transliterating Swedish å, ä or ö."""

    normalized = unicodedata.normalize("NFKC", value).casefold()
    normalized = normalized.translate(DASH_TRANSLATION)
    normalized = re.sub(r"\be\s+(\d{3,4})([a-z]{0,3})\b", r"e\1\2", normalized)
    normalized = PUNCTUATION_PATTERN.sub(" ", normalized)
    normalized = normalized.replace("-", " ")
    return re.sub(r"\s+", " ", normalized).strip()


def split_top_level_aliases(value: str) -> list[str]:
    """Split only source commas/semicolons outside parentheses."""

    segments: list[str] = []
    current: list[str] = []
    depth = 0
    for character in value:
        if character == "(":
            depth += 1
        elif character == ")" and depth:
            depth -= 1

        if character in {",", ";"} and depth == 0:
            segments.append("".join(current).strip())
            current = []
        else:
            current.append(character)
    segments.append("".join(current).strip())
    return [segment for segment in segments if segment]


def without_parenthetical_text(value: str) -> str:
    previous = value
    while True:
        current = re.sub(r"\s*\([^()]*\)", "", previous).strip()
        if current == previous:
            return current
        previous = current


def is_conservative_alias(value: str) -> bool:
    normalized = normalize_search_term(value)
    if len(normalized) < 2 or not any(character.isalnum() for character in normalized):
        return False
    if normalized in QUALIFIER_ONLY_ALIASES:
        return False
    if normalized.startswith(("dess ", "kan ", "om ", "utan ", "pga ")):
        return False
    return True


def build_aliases(name: str) -> list[str]:
    """Create only punctuation- and source-backed aliases."""

    candidates: list[str] = []
    source_segments = split_top_level_aliases(name)

    if len(source_segments) > 1:
        candidates.extend(source_segments)

    for segment in source_segments:
        without_parentheses = without_parenthetical_text(segment)
        if without_parentheses and without_parentheses != segment:
            candidates.append(without_parentheses)

    for match in E_NUMBER_PATTERN.finditer(name):
        number, suffix = match.groups()
        canonical = f"E{number}{suffix}"
        candidates.extend([canonical, f"E {number}{suffix}"])

    canonical_normalized = normalize_search_term(name)
    aliases: list[str] = []
    seen: set[str] = set()
    for candidate in candidates:
        candidate = candidate.strip(" \t\"'“”")
        normalized = normalize_search_term(candidate)
        if (
            not normalized
            or normalized == canonical_normalized
            or normalized in seen
            or not is_conservative_alias(candidate)
        ):
            continue
        aliases.append(candidate)
        seen.add(normalized)
    return aliases


def stable_item_id(
    category: str,
    subcategory: str | None,
    name: str,
    page: int,
    table_row: int,
) -> str:
    seed = "\x1f".join(
        [category, subcategory or "", name, str(page), str(table_row)]
    )
    digest = hashlib.sha256(seed.encode("utf-8")).hexdigest()[:12]
    slug = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    slug = re.sub(r"[^a-z0-9]+", "-", slug.casefold()).strip("-")[:42].rstrip("-")
    return f"sighi-{slug or 'post'}-{digest}"


def serialize_rating(value: str) -> int | str:
    return int(value) if value in {"0", "1", "2", "3"} else value


def bbox_as_list(bbox: tuple[float, float, float, float]) -> list[float]:
    return [round(coordinate, 2) for coordinate in bbox]


def analyze_aliases(items: list[dict[str, Any]]) -> dict[str, Any]:
    alias_index: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"displayForms": set(), "items": {}}
    )

    for item in items:
        for term in [item["name"], *item["aliases"]]:
            normalized = normalize_search_term(term)
            if not normalized:
                continue
            entry = alias_index[normalized]
            entry["displayForms"].add(term)
            entry["items"][item["id"]] = {
                "id": item["id"],
                "name": item["name"],
                "rating": item["rating"],
                "page": item["source"]["page"],
            }

    duplicates: list[dict[str, Any]] = []
    conflicts: list[dict[str, Any]] = []
    for normalized, entry in sorted(alias_index.items()):
        matched_items = sorted(
            entry["items"].values(), key=lambda item: (item["page"], item["id"])
        )
        if len(matched_items) < 2:
            continue
        report_entry = {
            "normalizedAlias": normalized,
            "displayForms": sorted(
                entry["displayForms"], key=lambda value: (value.casefold(), value)
            ),
            "items": matched_items,
        }
        duplicates.append(report_entry)
        if len({str(item["rating"]) for item in matched_items}) > 1:
            conflicts.append(report_entry)

    return {
        "normalizedSearchTerms": len(alias_index),
        "aliasesSharedByMultipleItems": len(duplicates),
        "ratingConflicts": len(conflicts),
        "duplicateAliases": duplicates,
        "ratingConflictDetails": conflicts,
    }


MANUAL_SAMPLE_EXPECTATIONS: list[dict[str, Any]] = [
    {
        "area": "Ägg",
        "page": 4,
        "tableRow": 3,
        "category": "Animaliska livsmedel",
        "subcategory": "Ägg",
        "name": "ägg, hönsägg, hela ägg",
        "rating": 1,
        "marks": [None, None, "L", None],
    },
    {
        "area": "Mjölkprodukter",
        "page": 4,
        "tableRow": 34,
        "category": "Animaliska livsmedel",
        "subcategory": "Mjölkprodukter",
        "name": "mjölk, pastöriserad",
        "rating": 0,
        "marks": [None, None, "?", None],
    },
    {
        "area": "Kött",
        "page": 5,
        "tableRow": 27,
        "category": "Animaliska livsmedel",
        "subcategory": "Kött",
        "name": "nötkött (färsk)",
        "rating": 0,
        "marks": ["H!", None, None, None],
    },
    {
        "area": "Fisk",
        "page": 6,
        "tableRow": 3,
        "category": "Animaliska livsmedel",
        "subcategory": "Fisk",
        "name": "fisk (fryst eller nyfångad)",
        "rating": 0,
        "marks": ["H!", "A", None, None],
    },
    {
        "area": "Skaldjur",
        "page": 6,
        "tableRow": 19,
        "category": "Animaliska livsmedel",
        "subcategory": "Skaldjur",
        "name": "räkor",
        "rating": 2,
        "marks": ["H!", None, "L", None],
    },
    {
        "area": "Spannmål",
        "page": 7,
        "tableRow": 2,
        "category": "Vegetabiliska livsmedel",
        "subcategory": "Stärkelsekällor",
        "name": "havre, havreflingor, havregryn",
        "rating": 0,
        "marks": [None, None, None, None],
    },
    {
        "area": "Nötter",
        "page": 8,
        "tableRow": 11,
        "category": "Vegetabiliska livsmedel",
        "subcategory": "Nötter",
        "name": "valnötter",
        "rating": 3,
        "marks": [None, "A", "L", None],
    },
    {
        "area": "Grönsaker",
        "page": 9,
        "tableRow": 7,
        "category": "Vegetabiliska livsmedel",
        "subcategory": "Grönsaker",
        "name": "broccoli",
        "rating": 0,
        "marks": [None, None, None, None],
    },
    {
        "area": "Frukt",
        "page": 12,
        "tableRow": 22,
        "category": "Vegetabiliska livsmedel",
        "subcategory": "Frukt",
        "name": "äpple",
        "rating": 0,
        "marks": [None, None, None, None],
    },
    {
        "area": "Drycker",
        "page": 18,
        "tableRow": 25,
        "category": "Dryck",
        "subcategory": "Koffeindrycker",
        "name": "Kaffe",
        "rating": 1,
        "marks": [None, None, None, None],
    },
    {
        "area": "E-nummer",
        "page": 21,
        "tableRow": 13,
        "category": "Tillsatser, hjälpämnen",
        "subcategory": None,
        "name": "E211,Natriumbensoat",
        "rating": 2,
        "marks": [None, None, "L", None],
    },
    {
        "area": "Tillsatser",
        "page": 19,
        "tableRow": 20,
        "category": "Tillsatser, hjälpämnen",
        "subcategory": None,
        "name": "bensoesyra, E210",
        "rating": 2,
        "marks": [None, None, "L", None],
    },
    {
        "area": "Bredningar och mixar",
        "page": 28,
        "tableRow": 26,
        "category": "Bredningar och mixar",
        "subcategory": None,
        "name": "Choklad, ljus/mörk",
        "rating": 2,
        "marks": [None, "A", None, None],
    },
]


def verify_manual_samples(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    by_position = {
        (item["source"]["page"], item["source"]["tableRow"]): item
        for item in items
    }
    checks: list[dict[str, Any]] = []
    source_mark_keys = [
        "richInHistamine",
        "otherAmines",
        "liberator",
        "blocker",
    ]

    for expectation in MANUAL_SAMPLE_EXPECTATIONS:
        position = (expectation["page"], expectation["tableRow"])
        item = by_position.get(position)
        if item is None:
            raise ExtractionError(
                f"Det manuella stickprovet saknas på sida {position[0]}, "
                f"tabellrad {position[1]}."
            )

        actual_marks = [item["sourceColumns"][key] for key in source_mark_keys]
        compared_fields = {
            "category": item["category"],
            "subcategory": item.get("subcategory"),
            "name": item["name"],
            "rating": item["rating"],
            "marks": actual_marks,
        }
        expected_fields = {
            key: expectation[key]
            for key in ["category", "subcategory", "name", "rating", "marks"]
        }
        if compared_fields != expected_fields:
            raise ExtractionError(
                f"Stickprovet {expectation['area']} avviker från den manuella "
                f"transkriberingen: {compared_fields!r} != {expected_fields!r}"
            )

        checks.append(
            {
                "area": expectation["area"],
                "status": "verified",
                "page": expectation["page"],
                "tableRow": expectation["tableRow"],
                "itemId": item["id"],
                "name": item["name"],
                "rating": item["rating"],
                "sourceColumns": item["sourceColumns"],
            }
        )
    return checks


def extract_dataset() -> tuple[dict[str, Any], dict[str, Any]]:
    if not PDF_PATH.exists():
        raise ExtractionError(f"Käll-PDF saknas: {PDF_PATH}")

    pdf_hash = sha256_file(PDF_PATH)
    if pdf_hash != EXPECTED_PDF_SHA256:
        raise ExtractionError(
            "Käll-PDF:ens SHA-256 avviker från den manuellt granskade versionen. "
            f"Förväntat {EXPECTED_PDF_SHA256}, fick {pdf_hash}."
        )

    items: list[dict[str, Any]] = []
    issues: list[dict[str, Any]] = []
    page_ledger: list[dict[str, Any]] = []
    category_events: list[dict[str, Any]] = []
    current_category: str | None = None
    current_subcategory: str | None = None

    with pdfplumber.open(PDF_PATH) as pdf:
        page_count = len(pdf.pages)
        if page_count != EXPECTED_PAGE_COUNT:
            raise ExtractionError(
                f"PDF:en har {page_count} sidor; {EXPECTED_PAGE_COUNT} förväntades."
            )

        first_page_text = pdf.pages[0].extract_text() or ""
        date_match = re.search(r"Uppdaterad:\s*(\d{4}-\d{2}-\d{2})", first_page_text)
        if not date_match or date_match.group(1) != EXPECTED_DOCUMENT_DATE:
            raise ExtractionError("Dokumentdatum kunde inte verifieras på PDF-sida 1.")

        for page_number in range(4, page_count + 1):
            page = pdf.pages[page_number - 1]
            tables = page.find_tables(TABLE_SETTINGS)
            if len(tables) != 1:
                raise ExtractionError(
                    f"PDF-sida {page_number} har {len(tables)} tabeller; exakt 1 förväntades."
                )

            table = tables[0]
            extracted_rows = table.extract(x_tolerance=1, y_tolerance=3)
            if not extracted_rows or len(extracted_rows[0]) != 8:
                raise ExtractionError(
                    f"PDF-sida {page_number} saknar förväntad tabell med 8 kolumner."
                )

            ledger = {
                "page": page_number,
                "bodyRows": len(table.rows) - 1,
                "itemRows": 0,
                "categoryRows": 0,
                "blankRows": 0,
                "excludedReviewRows": 0,
            }

            for table_row, (row_geometry, raw_cells) in enumerate(
                zip(table.rows[1:], extracted_rows[1:], strict=True), start=1
            ):
                cells = [clean_multiline_cell(cell) for cell in raw_cells]
                rating_text = cells[1]
                name = cells[6]
                notes = cells[7]
                row_crop = page.crop(
                    (0, row_geometry.bbox[1], page.width, row_geometry.bbox[3]),
                    strict=False,
                )
                row_text = clean_multiline_cell(
                    row_crop.extract_text(x_tolerance=1, y_tolerance=3)
                )
                words = row_crop.extract_words(extra_attrs=["fontname", "size"])
                first_word = words[0] if words else None
                is_category_style = bool(
                    first_word
                    and "RobotoSlab,Bold" in str(first_word.get("fontname", ""))
                    and float(first_word.get("x0", page.width)) < 45
                )

                if not name and row_text and is_category_style:
                    is_top_level = float(first_word["x0"]) < 27
                    if is_top_level:
                        current_category = row_text
                        current_subcategory = None
                        category_type = "category"
                    else:
                        current_subcategory = row_text
                        category_type = "subcategory"
                    category_events.append(
                        {
                            "type": category_type,
                            "name": row_text,
                            "page": page_number,
                            "tableRow": table_row,
                        }
                    )
                    ledger["categoryRows"] += 1
                    continue

                if not name:
                    if row_text or any(cells):
                        issue = {
                            "code": "missing_name",
                            "message": (
                                "Källraden har innehåll men saknar svensk beteckning; "
                                "ingen post skapades och inget namn gissades."
                            ),
                            "reviewStatus": "review_needed",
                            "page": page_number,
                            "tableRow": table_row,
                            "bbox": bbox_as_list(row_geometry.bbox),
                            "rawCells": cells,
                            "rawRowText": row_text,
                        }
                        issues.append(issue)
                        ledger["excludedReviewRows"] += 1
                    else:
                        ledger["blankRows"] += 1
                    continue

                if rating_text not in ALLOWED_RATINGS:
                    issues.append(
                        {
                            "code": "invalid_rating",
                            "message": (
                                "Källraden har en rating utanför den tillåtna skalan; "
                                "ingen post skapades och inget värde gissades."
                            ),
                            "reviewStatus": "review_needed",
                            "page": page_number,
                            "tableRow": table_row,
                            "bbox": bbox_as_list(row_geometry.bbox),
                            "rawCells": cells,
                            "rawRowText": row_text,
                        }
                    )
                    ledger["excludedReviewRows"] += 1
                    continue

                if current_category is None:
                    issues.append(
                        {
                            "code": "missing_category",
                            "message": (
                                "Källraden kunde inte kopplas till en kategori; ingen post "
                                "skapades och ingen kategori gissades."
                            ),
                            "reviewStatus": "review_needed",
                            "page": page_number,
                            "tableRow": table_row,
                            "bbox": bbox_as_list(row_geometry.bbox),
                            "rawCells": cells,
                            "rawRowText": row_text,
                        }
                    )
                    ledger["excludedReviewRows"] += 1
                    continue

                source_marks = {
                    "richInHistamine": cells[2] or None,
                    "otherAmines": cells[3] or None,
                    "liberator": cells[4] or None,
                    "blocker": cells[5] or None,
                }
                review_reasons: list[str] = []
                for column, mark in source_marks.items():
                    if (mark or "") not in ALLOWED_SOURCE_MARKS[column]:
                        review_reasons.append(f"unexpected_marker:{column}:{mark}")

                item_id = stable_item_id(
                    current_category,
                    current_subcategory,
                    name,
                    page_number,
                    table_row,
                )
                item: dict[str, Any] = {
                    "id": item_id,
                    "category": current_category,
                }
                if current_subcategory:
                    item["subcategory"] = current_subcategory
                item.update(
                    {
                        "name": name,
                        "aliases": build_aliases(name),
                        "rating": serialize_rating(rating_text),
                        "triggers": {
                            "highlyPerishable": source_marks["richInHistamine"] == "H!",
                            "highHistamine": source_marks["richInHistamine"] == "H",
                            "otherBiogenicAmines": source_marks["otherAmines"] == "A",
                            "liberator": source_marks["liberator"] == "L",
                            "daoBlocker": source_marks["blocker"] == "B",
                        },
                        "sourceColumns": {
                            "histamineCompatibility": serialize_rating(rating_text),
                            **source_marks,
                        },
                    }
                )
                uncertain_columns = [
                    column for column, mark in source_marks.items() if mark == "?"
                ]
                if uncertain_columns:
                    item["uncertainTriggerColumns"] = uncertain_columns
                if notes:
                    item["notes"] = notes
                item["source"] = {
                    "organization": "SIGHI",
                    "documentDate": EXPECTED_DOCUMENT_DATE,
                    "page": page_number,
                    "tableRow": table_row,
                }
                item["reviewStatus"] = (
                    "review_needed" if review_reasons else "verified"
                )
                if review_reasons:
                    item["reviewReasons"] = review_reasons
                    issues.append(
                        {
                            "code": "unexpected_source_marker",
                            "message": (
                                "En källkolumn innehåller en markering som inte definieras "
                                "av PDF:ens legend. Markeringen har bevarats utan tolkning."
                            ),
                            "reviewStatus": "review_needed",
                            "page": page_number,
                            "tableRow": table_row,
                            "bbox": bbox_as_list(row_geometry.bbox),
                            "itemId": item_id,
                            "rawCells": cells,
                            "reviewReasons": review_reasons,
                        }
                    )

                items.append(item)
                ledger["itemRows"] += 1

            accounted_rows = sum(
                ledger[key]
                for key in [
                    "itemRows",
                    "categoryRows",
                    "blankRows",
                    "excludedReviewRows",
                ]
            )
            if accounted_rows != ledger["bodyRows"]:
                raise ExtractionError(
                    f"Radbokföringen för sida {page_number} går inte ihop: "
                    f"{accounted_rows} av {ledger['bodyRows']} rader."
                )
            page_ledger.append(ledger)

    relevant_pages = [entry["page"] for entry in page_ledger if entry["itemRows"]]
    empty_table_pages = [
        entry["page"]
        for entry in page_ledger
        if not entry["itemRows"]
        and not entry["categoryRows"]
        and not entry["excludedReviewRows"]
    ]
    if empty_table_pages != EXPECTED_EMPTY_TABLE_PAGES:
        raise ExtractionError(
            f"Tomma tabellsidor avviker: {empty_table_pages!r} != "
            f"{EXPECTED_EMPTY_TABLE_PAGES!r}."
        )

    manual_checks = verify_manual_samples(items)
    alias_analysis = analyze_aliases(items)
    review_needed_items = sum(
        item["reviewStatus"] == "review_needed" for item in items
    )
    excluded_review_rows = sum(
        entry["excludedReviewRows"] for entry in page_ledger
    )

    dataset = {
        "schemaVersion": 1,
        "language": "sv",
        "source": {
            "organization": "SIGHI",
            "documentDate": EXPECTED_DOCUMENT_DATE,
            "pdfFile": PDF_RELATIVE_PATH.as_posix(),
            "pdfSha256": pdf_hash,
            "pageCount": EXPECTED_PAGE_COUNT,
        },
        "extraction": {
            "method": "pdfplumber-coordinate-tables",
            "relevantTablePages": relevant_pages,
            "emptyTablePages": empty_table_pages,
        },
        "items": items,
    }
    review = {
        "schemaVersion": 1,
        "source": dataset["source"],
        "summary": {
            "pdfPages": EXPECTED_PAGE_COUNT,
            "introductoryPages": [1, 2, 3],
            "tablePages": [entry["page"] for entry in page_ledger],
            "relevantTablePages": relevant_pages,
            "emptyTablePages": empty_table_pages,
            "bodyRowsInspected": sum(entry["bodyRows"] for entry in page_ledger),
            "categoryRows": sum(entry["categoryRows"] for entry in page_ledger),
            "extractedItems": len(items),
            "reviewNeededItems": review_needed_items,
            "excludedReviewRows": excluded_review_rows,
            "reviewIssues": len(issues),
        },
        "triggerLegend": {
            "H!": "Mycket lättfördärvlig / snabb histaminbildning",
            "H": "Hög histaminhalt",
            "A": "Andra biogena aminer",
            "L": "Frisättare av mastcellsmediatorer",
            "B": "Blockerare av DAO eller andra histaminnedbrytande enzymer",
        },
        "issues": issues,
        "aliasAnalysis": alias_analysis,
        "manualChecks": manual_checks,
        "categoryEvents": category_events,
        "pageLedger": page_ledger,
    }
    return dataset, review


def markdown_escape(value: object) -> str:
    return str(value).replace("|", "\\|").replace("\n", " ")


def render_audit(dataset: dict[str, Any], review: dict[str, Any]) -> str:
    summary = review["summary"]
    alias_summary = review["aliasAnalysis"]
    sample_rows = "\n".join(
        "| {area} | {page} | {name} | {rating} | Godkänd |".format(
            area=markdown_escape(check["area"]),
            page=check["page"],
            name=markdown_escape(check["name"]),
            rating=check["rating"],
        )
        for check in review["manualChecks"]
    )
    relevant_range = (
        f"{summary['relevantTablePages'][0]}–{summary['relevantTablePages'][-1]}"
    )
    return f"""# Dataaudit för SIGHI SV

Detta dokument genereras av `scripts/extract-sighi-data.py`. Den enda källan för
ratings, markeringar, svenska beteckningar och kommentarer är den lokala PDF-filen.

## Källa och omfattning

- Fil: `{dataset['source']['pdfFile']}`
- Dokumentdatum: `{dataset['source']['documentDate']}`
- SHA-256: `{dataset['source']['pdfSha256']}`
- PDF-sidor: {summary['pdfPages']}
- Introduktionssidor: 1–3
- Relevanta tabellsidor: {relevant_range} ({len(summary['relevantTablePages'])} sidor)
- Tomma tabellsidor: {', '.join(map(str, summary['emptyTablePages']))}
- Inspekterade tabellrader, exklusive rubrikrader: {summary['bodyRowsInspected']}
- Extraherade poster: {summary['extractedItems']}
- Poster med `review_needed`: {summary['reviewNeededItems']}
- Exkluderade källrader som kräver granskning: {summary['excludedReviewRows']}

## Extraktionsmetod

Tabellernas horisontella och vertikala linjer identifieras med pdfplumber. Varje
rad beskärs efter PDF-koordinater och de åtta cellerna läses separat. Kategori och
underkategori identifieras genom källans rubrikfont och indrag. Visuella radbrytningar
slås ihop, men den svenska beteckningens ord, skiftläge och diakritiska tecken bevaras.

Rating och alla H!/H/A/L/B-kolumner sparas både i den förenklade modellen och som
exakta källkolumner. Ett frågetecken i källan bevaras som osäker kolumninformation
och omvandlas inte till en positiv trigger.

## Granskningspunkter

- PDF-sida 6 innehåller ett fristående `!` i kolumnen Frisättare för cornflakes.
  Symbolen definieras inte i dokumentets legend. Den sparas ordagrant, ges ingen
  medicinsk tolkning och posten markeras `review_needed`.
- PDF-sida 16 innehåller en rad med rating `0` men utan svensk beteckning. Raden
  finns i granskningsrapporten men blir ingen datapost eftersom ett namn inte får
  gissas.

Fullständiga koordinater, råceller och sidbokföring finns i
`data/generated/extraction-review.json`.

## Aliasaudit

- Unika normaliserade söktermer: {alias_summary['normalizedSearchTerms']}
- Termer som delas av flera poster: {alias_summary['aliasesSharedByMultipleItems']}
- Delade termer med olika ratings: {alias_summary['ratingConflicts']}

Delade alias och ratingkonflikter är rapporterade som källnära observationer, inte
automatiskt sammanslagna poster. Det minskar risken för falska träffar.

## Manuella regressionsstickprov

Förväntningarna nedan är manuellt avlästa mot PDF-tabellen och verifieras vid varje
extraktion, inklusive svenska å, ä och ö.

| Område | PDF-sida | Beteckning SV | Rating | Kontroll |
| --- | ---: | --- | ---: | --- |
{sample_rows}

## Reproducera

```sh
python -m pip install -r requirements-data.txt
npm run data:extract
npm run data:validate
```

`src/data/sighi.sv.json` skrivs som en validerad publik projektion. Den innehåller
de medicinska värden och källsidor som frontend behöver, men inte PDF-sökväg,
källhash, extraktionsbokföring, tabellrader eller interna granskningsorsaker.
Frontendanalys och OCR ingår inte i denna datapipeline.
"""


def write_json(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps(value, ensure_ascii=False, indent=2) + "\n"
    path.write_text(serialized, encoding="utf-8", newline="\n")


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8")

    dataset, review = extract_dataset()
    write_json(GENERATED_DATA_PATH, dataset)
    write_json(REVIEW_PATH, review)
    write_json(FRONTEND_DATA_PATH, build_frontend_dataset(dataset))
    AUDIT_PATH.write_text(
        render_audit(dataset, review), encoding="utf-8", newline="\n"
    )

    summary = review["summary"]
    alias_summary = review["aliasAnalysis"]
    print("SIGHI-extraktion klar")
    print(f"  PDF-sidor: {summary['pdfPages']}")
    print(f"  Relevanta tabellsidor: {len(summary['relevantTablePages'])}")
    print(f"  Extraherade poster: {summary['extractedItems']}")
    print(f"  review_needed-poster: {summary['reviewNeededItems']}")
    print(f"  Exkluderade granskningsrader: {summary['excludedReviewRows']}")
    print(f"  Alias med ratingkonflikt: {alias_summary['ratingConflicts']}")


if __name__ == "__main__":
    main()
