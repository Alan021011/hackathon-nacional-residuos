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

1. **Map**: Bolivia → Cochabamba, with sample collectors (prices, pickup) and sample recycling plants.
2. **Detector**: photo → AI suggests the material → a person confirms or corrects → separation steps and buyers.
3. **Pickup request**: sent to the collector view, which accepts or rejects it. No personal data is asked.
4. **Ideas**: composting, paper cat litter and reuse guides.

## AI in the product

| Module | AI? | Why |
|---|---|---|
| Material detector | Yes: CLIP (`Xenova/clip-vit-base-patch32`, quantized), zero-shot, in the browser | Recognises materials from a photo without a server or API key. The photo never leaves the device. The model (about 154 MB) is downloaded on first use. |
| Colour baseline | No | Decides the same test photos by average colour. It is the comparison point. |
| Map, price ranking, requests, guides | No | Deterministic data; AI would add errors without benefit. |

**Evaluation:** open Detector → "Evaluar el detector con fotos de prueba". Name each file by class (`pet_01.jpg`, `carton_02.jpg`) and export the CSV.
**Results:** pending, to be measured with real photos.

**Human oversight and errors:** below 60% confidence no option is preselected, and the person always confirms. If the model cannot load, the material is chosen by hand.

## Data and limits

- All collectors, plants and prices are **fictitious samples**.
- Boundaries (lab-tecnosocial) are for reference only. Base map: Esri.
- Requests and published points are stored only in this browser (single-device demo).

## AI usage declaration

- **AI coding tools used:** Claude Code (detector, views, pickup flow and README sections). _Team: add any other tool and review this list._
- **Designed by the team:** _to be completed (concept, screen sketch, ...)._
