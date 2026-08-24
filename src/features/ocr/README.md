# Lokal OCR

OCR körs lokalt i webbläsaren med Tesseract.js och svensk språkmodell. Modulen
validerar JPG, JPEG, PNG och WebP, skalar ned mycket stora bilder med bibehållet
bildförhållande och normaliserar orienteringen före textigenkänning.

Tesseract importeras dynamiskt. Worker, WebAssembly-kärna och språkdata publiceras
av Vite under `/ocr-assets/` från versionslåsta npm-paket. `cacheMethod: "none"`
används för att inte skapa någon Tesseract-cache i IndexedDB. Ingrediensbilden
lagras inte permanent och skickas inte till en extern tjänst.
