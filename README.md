# Hackathon Nacional 2026 — From waste to resource

**Challenge:** reduce the waste that ends up in Bolivian dumpsites and recover more of what is thrown away today.

**Working idea (to be confirmed):** a verification layer for the informal recycling chain. Each purchase at a collection center is recorded with a photo of the bag on the scale and the handwritten receipt. AI extracts material, weight and price, flags inconsistencies, and a human verifier approves the records that can be certified.

> We help **the verifier at a Cochabamba collection center** decide **which purchase records can be certified and which need review**, and we prove it with **a set of real records (scale photos and receipts) with seeded errors and fraud**.

## Run it

```
npm install
npm run dev
```

## What the prototype does

1. **Map**: Bolivia → Cochabamba, with sample collectors (prices, pickup), public recycling places and animated example garbage trucks.
2. **Detector**: photo → AI suggests the material → a person confirms or corrects → separation steps and buyers.
3. **Pickup request**: sent to the collector view, which accepts or rejects it. No personal data is asked.
4. **Ideas**: composting, paper cat litter and reuse guides.
5. **Routes**: a one-screen dashboard with a tilted street map per municipality (Cercado, Colcapirhua, Quillacollo, Sacaba) that says which zones are collected each day, with ordered stops, simulated trucks, real recycling places and the estimated distance and diesel saved.

Rebuild the data (needs internet): `node scripts/generar-rutas.mjs` and `node scripts/generar-lugares.mjs`.

## AI in the product

| Module | AI? | Why |
|---|---|---|
| Material detector | Yes: CLIP (`Xenova/clip-vit-base-patch32`, quantized), zero-shot, in the browser | Recognises materials from a photo without a server or API key. The photo never leaves the device. The model (about 154 MB) is downloaded on first use. |
| Colour baseline | No | Decides the same test photos by average colour. It is the comparison point. |
| Route ordering | No: nearest neighbour + 2-opt | A classic algorithm solves a few stops reliably and can be explained. |
| Map, price ranking, requests, guides | No | Deterministic data; AI would add errors without benefit. |

**Evaluation:** open Detector → "Evaluar el detector con fotos de prueba". Name each file by class (`pet_01.jpg`, `carton_02.jpg`) and export the CSV.
**Results:** pending, to be measured with real photos.

**Human oversight and errors:** below 60% confidence no option is preselected, and the person always confirms. If the model cannot load, the material is chosen by hand.

## Data and limits

- Collectors and their prices are **fictitious samples**.
- Recycling plants and shops are public places with approximate coordinates from open maps; hours and accepted materials must be confirmed on site.
- Collection zones, stops, the weekly calendar and all trucks are **examples or simulation**. There is no GPS and this is not the official schedule.
- Route savings compare the optimised order with visiting the same example stops in list order, not with a real municipal route. Assumptions (`src/data/zonas.js`): 0.5 L/km, Bs 9.8/L, 12 km/h, 4 min per stop.
- Street geometry and distances: OSRM public server over OpenStreetMap data, precomputed.
- Recycling plants, shops and containers on the route map: OpenStreetMap via Overpass (© OpenStreetMap contributors, ODbL), plus the public places above. Unnamed places are left out and no contact data is stored.
- Route map background: OpenFreeMap vector tiles, with OpenStreetMap raster tiles as fallback.
- The "collections per day" chart assumes earlier days were completed: it is an example, there is no history.
- Boundaries (lab-tecnosocial) are for reference only. Base map: OpenStreetMap contributors.
- Requests and published points are stored only in this browser (single-device demo).

## AI usage declaration

- **AI coding tools used:** Claude Code (detector, views, pickup flow, route dashboard and README sections). _Team: add any other tool and review this list._
- **Designed by the team:** _to be completed (concept, screen sketch, ...)._
