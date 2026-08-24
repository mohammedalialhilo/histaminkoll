# Datapipeline

- `extract-sighi-data.py` läser den granskade PDF-versionen koordinatbaserat med
  pdfplumber och skriver genererad data, en minimerad publik frontendprojektion,
  granskningsrapport och dataaudit.
- `validate-sighi-data.py` validerar datamodell, källrader, tomsidor, alias,
  ratingkonflikter och att frontenddatasetet exakt motsvarar den tillåtna publika
  projektionen.

Installera de låsta Python-beroendena med:

```sh
python -m pip install -r requirements-data.txt
```

Kör därefter `npm run data:extract` och `npm run data:validate`.
