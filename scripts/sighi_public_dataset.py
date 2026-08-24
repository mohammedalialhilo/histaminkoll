"""Create the minimal SIGHI dataset that is safe and necessary for the frontend."""

from __future__ import annotations

from typing import Any


OPTIONAL_PUBLIC_ITEM_FIELDS = (
    "subcategory",
    "uncertainTriggerColumns",
    "notes",
)


def build_frontend_dataset(dataset: dict[str, Any]) -> dict[str, Any]:
    """Remove extraction-only metadata without changing medical values."""

    public_items: list[dict[str, Any]] = []
    for item in dataset["items"]:
        public_item = {
            "id": item["id"],
            "category": item["category"],
            "name": item["name"],
            "aliases": item["aliases"],
            "rating": item["rating"],
            "triggers": item["triggers"],
            "sourceColumns": item["sourceColumns"],
            "source": {"page": item["source"]["page"]},
        }
        if item["reviewStatus"] == "review_needed":
            public_item["reviewNeeded"] = True
        for field in OPTIONAL_PUBLIC_ITEM_FIELDS:
            if field in item:
                public_item[field] = item[field]
        public_items.append(public_item)

    return {
        "schemaVersion": dataset["schemaVersion"],
        "language": dataset["language"],
        "source": {
            "organization": dataset["source"]["organization"],
            "documentDate": dataset["source"]["documentDate"],
        },
        "items": public_items,
    }
