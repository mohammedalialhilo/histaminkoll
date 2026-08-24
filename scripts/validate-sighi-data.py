#!/usr/bin/env python3
"""Validate generated SIGHI data against its source PDF and schema invariants."""

from __future__ import annotations

import hashlib
import json
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path
from typing import Any

import pdfplumber

from sighi_public_dataset import build_frontend_dataset


PROJECT_ROOT = Path(__file__).resolve().parents[1]
PDF_PATH = (
    PROJECT_ROOT
    / "reference/SIGHI-FoodList_SV_Histamin_alphabetisch_inKategorien.pdf"
)
DATA_PATH = PROJECT_ROOT / "data/generated/sighi.sv.json"
FRONTEND_DATA_PATH = PROJECT_ROOT / "src/data/sighi.sv.json"
REVIEW_PATH = PROJECT_ROOT / "data/generated/extraction-review.json"

EXPECTED_PDF_SHA256 = (
    "ff3056b11b0f47af8f150d77f5dde5b14eecef11aab154e9f999fe95339745dd"
)
EXPECTED_EMPTY_PAGES = [29, 30, 31, 32]
ALLOWED_RATINGS: set[int | str] = {0, 1, 2, 3, "?", "-"}
ALLOWED_RATING_TEXT = {"0", "1", "2", "3", "?", "-"}
EXPECTED_TRIGGER_KEYS = {
    "highlyPerishable",
    "highHistamine",
    "otherBiogenicAmines",
    "liberator",
    "daoBlocker",
}
EXPECTED_SOURCE_COLUMN_KEYS = {
    "histamineCompatibility",
    "richInHistamine",
    "otherAmines",
    "liberator",
    "blocker",
}
ALLOWED_SOURCE_VALUES = {
    "richInHistamine": {None, "H", "H!", "?"},
    "otherAmines": {None, "A", "?"},
    "liberator": {None, "L", "?", "!"},
    "blocker": {None, "B", "?"},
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


def normalize_search_term(value: str) -> str:
    normalized = unicodedata.normalize("NFKC", value).casefold()
    normalized = normalized.translate(DASH_TRANSLATION)
    normalized = re.sub(r"\be\s+(\d{3,4})([a-z]{0,3})\b", r"e\1\2", normalized)
    normalized = PUNCTUATION_PATTERN.sub(" ", normalized)
    normalized = normalized.replace("-", " ")
    return re.sub(r"\s+", " ", normalized).strip()


def clean_cell(value: str | None) -> str:
    return re.sub(r"\s+", " ", value or "").strip()


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source_file:
        for block in iter(lambda: source_file.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def load_json(path: Path) -> dict[str, Any]:
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise RuntimeError(f"Kunde inte läsa {path}: {error}") from error
    if not isinstance(value, dict):
        raise RuntimeError(f"{path} måste innehålla ett JSON-objekt.")
    return value


def source_row_counts() -> tuple[int, int, dict[int, dict[str, int]]]:
    item_rows = 0
    excluded_candidate_rows = 0
    pages: dict[int, dict[str, int]] = {}
    with pdfplumber.open(PDF_PATH) as pdf:
        for page_number in range(4, len(pdf.pages) + 1):
            tables = pdf.pages[page_number - 1].find_tables(TABLE_SETTINGS)
            if len(tables) != 1:
                raise RuntimeError(
                    f"Källkontroll: sida {page_number} har {len(tables)} tabeller."
                )
            rows = tables[0].extract(x_tolerance=1, y_tolerance=3)[1:]
            page_items = 0
            page_excluded = 0
            for row in rows:
                rating = clean_cell(row[1])
                name = clean_cell(row[6])
                if name:
                    page_items += 1
                elif rating in ALLOWED_RATING_TEXT:
                    page_excluded += 1
            pages[page_number] = {
                "bodyRows": len(rows),
                "itemRows": page_items,
                "excludedCandidateRows": page_excluded,
            }
            item_rows += page_items
            excluded_candidate_rows += page_excluded
    return item_rows, excluded_candidate_rows, pages


def analyze_aliases(items: list[dict[str, Any]]) -> tuple[int, int, int]:
    alias_index: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"ids": set(), "ratings": set()}
    )
    for item in items:
        for term in [item.get("name", ""), *item.get("aliases", [])]:
            normalized = normalize_search_term(term)
            if normalized:
                alias_index[normalized]["ids"].add(item.get("id"))
                alias_index[normalized]["ratings"].add(str(item.get("rating")))

    duplicates = sum(len(value["ids"]) > 1 for value in alias_index.values())
    conflicts = sum(
        len(value["ids"]) > 1 and len(value["ratings"]) > 1
        for value in alias_index.values()
    )
    return len(alias_index), duplicates, conflicts


def validate() -> tuple[list[str], list[str], dict[str, int]]:
    errors: list[str] = []
    warnings: list[str] = []
    dataset = load_json(DATA_PATH)
    review = load_json(REVIEW_PATH)

    if not FRONTEND_DATA_PATH.exists():
        errors.append("Frontendkopian src/data/sighi.sv.json saknas.")
    else:
        frontend_dataset = load_json(FRONTEND_DATA_PATH)
        try:
            expected_frontend_dataset = build_frontend_dataset(dataset)
        except (KeyError, TypeError) as error:
            errors.append(f"Kunde inte skapa förväntad frontendprojektion: {error}")
        else:
            if frontend_dataset != expected_frontend_dataset:
                errors.append(
                    "Frontenddatasetet avviker från den minimala publika projektionen."
                )

    if sha256_file(PDF_PATH) != EXPECTED_PDF_SHA256:
        errors.append("Käll-PDF:ens SHA-256 avviker från den granskade versionen.")
    if dataset.get("schemaVersion") != 1 or dataset.get("language") != "sv":
        errors.append("Datasetets schemaVersion/language är ogiltig.")
    if dataset.get("source", {}).get("pdfSha256") != EXPECTED_PDF_SHA256:
        errors.append("Datasetets källhash matchar inte PDF-filen.")
    if dataset.get("source", {}).get("pageCount") != 32:
        errors.append("Datasetets sidantal ska vara 32.")
    if dataset.get("extraction", {}).get("emptyTablePages") != EXPECTED_EMPTY_PAGES:
        errors.append("Datasetets tomma tabellsidor ska vara 29–32.")

    items = dataset.get("items")
    if not isinstance(items, list):
        errors.append("Datasetets items måste vara en lista.")
        items = []

    ids: set[str] = set()
    reviewed_items = 0
    source_pages: set[int] = set()
    for index, item in enumerate(items):
        location = f"items[{index}]"
        if not isinstance(item, dict):
            errors.append(f"{location} är inte ett objekt.")
            continue

        item_id = item.get("id")
        if not isinstance(item_id, str) or not item_id:
            errors.append(f"{location} saknar id.")
        elif item_id in ids:
            errors.append(f"Dubblett-id: {item_id}")
        else:
            ids.add(item_id)

        name = item.get("name")
        if not isinstance(name, str) or not name.strip():
            errors.append(f"{location} saknar namn.")
        elif "�" in name:
            errors.append(f"{location} innehåller Unicode-ersättningstecken i namnet.")
        if not isinstance(item.get("category"), str) or not item["category"].strip():
            errors.append(f"{location} saknar kategori.")

        rating = item.get("rating")
        if type(rating) not in {int, str} or rating not in ALLOWED_RATINGS:
            errors.append(f"{location} har ogiltig rating: {rating!r}")

        triggers = item.get("triggers")
        if not isinstance(triggers, dict) or set(triggers) != EXPECTED_TRIGGER_KEYS:
            errors.append(f"{location} har fel triggerfält.")
        elif any(type(value) is not bool for value in triggers.values()):
            errors.append(f"{location} har triggerfält som inte är boolean.")

        source_columns = item.get("sourceColumns")
        if (
            not isinstance(source_columns, dict)
            or set(source_columns) != EXPECTED_SOURCE_COLUMN_KEYS
        ):
            errors.append(f"{location} har felaktiga källkolumner.")
        else:
            if source_columns["histamineCompatibility"] != rating:
                errors.append(f"{location} har rating som avviker från källkolumnen.")
            for column, allowed in ALLOWED_SOURCE_VALUES.items():
                if source_columns[column] not in allowed:
                    errors.append(
                        f"{location} har ogiltigt källvärde i {column}: "
                        f"{source_columns[column]!r}"
                    )

            if isinstance(triggers, dict) and set(triggers) == EXPECTED_TRIGGER_KEYS:
                expected_triggers = {
                    "highlyPerishable": source_columns["richInHistamine"] == "H!",
                    "highHistamine": source_columns["richInHistamine"] == "H",
                    "otherBiogenicAmines": source_columns["otherAmines"] == "A",
                    "liberator": source_columns["liberator"] == "L",
                    "daoBlocker": source_columns["blocker"] == "B",
                }
                if triggers != expected_triggers:
                    errors.append(f"{location} har triggers som avviker från källmarkeringarna.")

            expected_uncertain = [
                column
                for column in [
                    "richInHistamine",
                    "otherAmines",
                    "liberator",
                    "blocker",
                ]
                if source_columns[column] == "?"
            ]
            if item.get("uncertainTriggerColumns", []) != expected_uncertain:
                errors.append(f"{location} har fel uncertainTriggerColumns.")

        aliases = item.get("aliases")
        if not isinstance(aliases, list) or any(
            not isinstance(alias, str) or not alias.strip() for alias in aliases or []
        ):
            errors.append(f"{location} har ogiltiga alias.")
        elif isinstance(name, str):
            normalized_aliases = [normalize_search_term(alias) for alias in aliases]
            if len(normalized_aliases) != len(set(normalized_aliases)):
                errors.append(f"{location} har interna aliasdubbletter.")
            if normalize_search_term(name) in normalized_aliases:
                errors.append(f"{location} upprepar hela namnet som alias.")

        source = item.get("source")
        if not isinstance(source, dict):
            errors.append(f"{location} saknar källa.")
        else:
            if source.get("organization") != "SIGHI":
                errors.append(f"{location} har fel källorganisation.")
            if source.get("documentDate") != "2024-08-29":
                errors.append(f"{location} har fel dokumentdatum.")
            page = source.get("page")
            if type(page) is not int or not 4 <= page <= 28:
                errors.append(f"{location} har ogiltig källsida: {page!r}")
            else:
                source_pages.add(page)
            if type(source.get("tableRow")) is not int or source["tableRow"] < 1:
                errors.append(f"{location} har ogiltig tabellrad.")

        review_status = item.get("reviewStatus")
        if review_status not in {"verified", "review_needed"}:
            errors.append(f"{location} har ogiltig reviewStatus.")
        elif review_status == "review_needed":
            reviewed_items += 1
            if not item.get("reviewReasons"):
                errors.append(f"{location} behöver granskning men saknar orsak.")
        elif item.get("reviewReasons"):
            errors.append(f"{location} är verifierad men har reviewReasons.")

    expected_relevant_pages = list(range(4, 29))
    if sorted(source_pages) != expected_relevant_pages:
        errors.append("Alla relevanta tabellsidor 4–28 finns inte representerade.")
    if any(item.get("source", {}).get("page") in EXPECTED_EMPTY_PAGES for item in items):
        errors.append("Tomma PDF-sidor 29–32 har skapat poster.")

    source_items, source_excluded, source_pages_report = source_row_counts()
    if source_items != len(items):
        errors.append(
            f"Källan har {source_items} namngivna datarader men datasetet har {len(items)} poster."
        )
    review_summary = review.get("summary", {})
    if review_summary.get("extractedItems") != len(items):
        errors.append("Granskningsrapportens postantal avviker från datasetet.")
    if review_summary.get("excludedReviewRows") != source_excluded:
        errors.append("Exkluderade källrader är inte fullständigt rapporterade.")
    if review_summary.get("reviewNeededItems") != reviewed_items:
        errors.append("Antalet review_needed-poster avviker i granskningsrapporten.")

    ledger = review.get("pageLedger", [])
    if not isinstance(ledger, list) or len(ledger) != 29:
        errors.append("Sidbokföringen ska innehålla PDF-sidorna 4–32.")
    else:
        for entry in ledger:
            page = entry.get("page")
            actual = source_pages_report.get(page)
            if actual is None or entry.get("bodyRows") != actual["bodyRows"]:
                errors.append(f"Sidbokföringen avviker på sida {page}.")
                continue
            accounted = sum(
                entry.get(key, -1)
                for key in [
                    "itemRows",
                    "categoryRows",
                    "blankRows",
                    "excludedReviewRows",
                ]
            )
            if accounted != entry["bodyRows"]:
                errors.append(f"Rader har tappats tyst i bokföringen för sida {page}.")
            if page in EXPECTED_EMPTY_PAGES and entry.get("itemRows") != 0:
                errors.append(f"Tom sida {page} har datarader i bokföringen.")

    normalized_count, duplicate_count, conflict_count = analyze_aliases(items)
    review_aliases = review.get("aliasAnalysis", {})
    expected_alias_counts = {
        "normalizedSearchTerms": normalized_count,
        "aliasesSharedByMultipleItems": duplicate_count,
        "ratingConflicts": conflict_count,
    }
    for key, value in expected_alias_counts.items():
        if review_aliases.get(key) != value:
            errors.append(f"Aliasrapportens {key} avviker: {review_aliases.get(key)} != {value}")

    e_number_forms = {normalize_search_term(value) for value in ["E211", "E 211", "e211", "e 211"]}
    if e_number_forms != {"e211"}:
        errors.append("E-nummernormalisering ger inte samma sökterm för E211-varianterna.")
    all_terms = {
        normalize_search_term(term)
        for item in items
        for term in [item.get("name", ""), *item.get("aliases", [])]
    }
    if "e211" not in all_terms:
        errors.append("E211 saknas i det sökbara aliasindexet.")

    all_names = " ".join(
        item.get("name", "") for item in items if isinstance(item, dict)
    )
    for character in "åäö":
        if character not in all_names:
            warnings.append(f"Tecknet {character!r} förekommer inte bland namnen.")

    if duplicate_count:
        warnings.append(
            f"{duplicate_count} normaliserade söktermer delas av flera poster; "
            "samtliga finns i extraction-review.json."
        )
    if conflict_count:
        warnings.append(
            f"{conflict_count} delade söktermer har olika ratings; ingen automatisk "
            "sammanslagning har gjorts."
        )
    if reviewed_items or source_excluded:
        warnings.append(
            f"{reviewed_items} poster och {source_excluded} exkluderade källrader "
            "kräver manuell granskning."
        )

    metrics = {
        "items": len(items),
        "reviewedItems": reviewed_items,
        "excludedRows": source_excluded,
        "duplicateAliases": duplicate_count,
        "ratingConflicts": conflict_count,
    }
    return errors, warnings, metrics


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8")

    try:
        errors, warnings, metrics = validate()
    except (RuntimeError, OSError) as error:
        print(f"VALIDERINGSFEL: {error}", file=sys.stderr)
        raise SystemExit(1) from error

    if errors:
        print("SIGHI-datavalidering MISSLYCKADES", file=sys.stderr)
        for error in errors:
            print(f"  FEL: {error}", file=sys.stderr)
        raise SystemExit(1)

    print("SIGHI-datavalidering GODKÄND")
    print(f"  Poster: {metrics['items']}")
    print(f"  review_needed-poster: {metrics['reviewedItems']}")
    print(f"  Exkluderade granskningsrader: {metrics['excludedRows']}")
    print(f"  Delade alias: {metrics['duplicateAliases']}")
    print(f"  Alias med ratingkonflikt: {metrics['ratingConflicts']}")
    for warning in warnings:
        print(f"  RAPPORTERAT: {warning}")


if __name__ == "__main__":
    main()
