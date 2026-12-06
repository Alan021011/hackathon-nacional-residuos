# Hackathon Nacional 2026 — From waste to resource

**Challenge:** reduce the waste that ends up in Bolivian dumpsites and recover more of what is thrown away today.

**Working idea (to be confirmed):** a verification layer for the informal recycling chain. Each purchase at a collection center is recorded with a photo of the bag on the scale and the handwritten receipt. AI extracts material, weight and price, flags inconsistencies, and a human verifier approves the records that can be certified.

> We help **the verifier at a Cochabamba collection center** decide **which purchase records can be certified and which need review**, and we prove it with **a set of real records (scale photos and receipts) with seeded errors and fraud**.

## Run it

Requires Node.js 22.13 or newer (the server uses the built-in `node:sqlite`).

```
npm install
npm run dev      # API on :3001 + web on :5173 (Vite proxies /api)
npm test         # API and sync tests
```

**Live demo on several phones:** `npm run build` and then `npm start`. One process serves the web and the API on port 3001 and prints the laptop's local-network address (for example `http://192.168.1.20:3001`). Phones on the same Wi-Fi open that address.

**Phone as camera, laptop as screen:** `npm run panel` (port 5444, this computer only), open an https tunnel to that port (for example `cloudflared tunnel --url http://127.0.0.1:5444`) and open `http://localhost:5444/#panel`. Scan the QR code with the phone. The phone sends real-time video straight to the laptop (WebRTC, with Cloudflare's STUN server only to find the route); if the two devices cannot connect directly, it falls back to sending still frames through the server. For direct video, the simplest setup is to connect the laptop to the phone's hotspot.

**One command (Windows):** `npm run escaner` builds the web, starts the CICLO server on port 3001 if it is not running, starts the panel (port 5444, which forwards every data request to 3001, so the whole app works through the tunnel), opens the Cloudflare tunnel (retrying if Cloudflare refuses) and opens `#panel`; Ctrl+C stops everything. `npm run escaner -- -SinTunel` runs it on this computer only. Requirements and troubleshooting, in Spanish for the team: [ESCANER.md](ESCANER.md).

## Deploy (Render)

`render.yaml` describes one Render web service (free plan): `npm ci && npm run build`, then `npm start`, health check `/api/salud`, Node 22. Create it from the Render dashboard with **New → Blueprint** and this repository; every push to `main` redeploys. The public address is read from `RENDER_EXTERNAL_URL`, so the live panel's QR and the NFC tag URLs use it. On the free plan the service sleeps after 15 minutes without visits (about 50 s to wake up) and the SQLite demo data is emptied on restart or redeploy: open the site a minute before presenting and use "Fill example bins".

## Architecture

```
phone (React PWA) ──► local queue (localStorage) ──► REST API (Express) ──► SQLite
        ▲                                                │
        └──────────── live events (Server-Sent Events) ◄─┘
```

- `server/`: Express API, SQLite storage (`server/db.js` is the only file that knows SQL), input validation and live events.
- `src/datos/`: offline-first sync. Every change is saved on the device first, shown at once and sent in order when there is a connection. Ids are created on the phone, so a retry never duplicates a request.
- A pickup request can only be answered once: if two collectors respond, the second gets a `409` and a notice.
- Without a server (for example, the web published alone) the app still works on a single device.

| Endpoint | Use |
|---|---|
| `GET /api/estado` | Requests, published points and human reviews |
| `POST /api/solicitudes` | New pickup request (idempotent by id) |
| `PATCH /api/solicitudes/:id` | Accept or reject (`409` if already answered) |
| `POST /api/puntos` | Publish a collection point |
| `POST /api/revisiones` | Human confirmation or correction of the AI suggestion |
| `GET /api/eventos` | Live updates (SSE) |
| `GET /api/mapas/ubicar?q=` | Address (Nominatim), coordinates or a Google Maps link (short links are followed only inside Google Maps domains) → a point |
| `GET /api/reportes` · `POST /api/reportes` | Neighbour reports (full container, dump, missed pickup); position rounded to ~10 m, kept "unverified" |
| `GET /api/mapas/cerca?lat=&lng=` | OpenStreetMap waste containers and recycling points within 3 km (position rounded to ~100 m before asking Overpass) |
| `GET /api/contenedores` | Bins with weight, fill level, state, pickup alerts and totals |
| `POST /api/contenedores/:id/depositos` | One deposit into a bin (idempotent by id); opens a pickup alert when the bin crosses its threshold |
| `POST /api/contenedores/:id/recojos` | Operator emptied the bin: weighed kg, photo review (AI, rule, human) and closes the alert |
| `POST /api/entregas` | Compost centre weighs the truck load: accepted and rejected kg |
| `POST /api/demo/llenar` | Fill simulation: brings the example bins to preset levels; body `{ excluir: [ids] }` leaves those bins alone (for NFC) |
| `POST /api/rutas/trazar` | Street path for an ordered list of points (OSRM, cached; straight lines if it fails) |
| `POST /api/demo/reiniciar` | Resets the CICLO demo: empty bins, no deposits, alerts, pickups, deliveries or neighbour reports ("Reset the demo" button on the Containers dashboard, asks for confirmation) |

## What the prototype does

**Three entry points.** The **landing page** (`/`) explains CICLO to anyone in one scroll: an address search that opens CICLO MAPS on that zone, a 3D map of example collection trucks moving on Santa Cruz routes (a Monday night shift replayed 10 times faster and labelled as a simulation), what you can do (trucks in your area, live containers, waste detector, where to recycle, report a problem, sorting guide), the live demo bins with their fill level, how the cycle works, benefits for neighbours, markets and restaurants, the municipality and organic-waste recovery centres, what organic waste becomes (six uses), and what is real versus example. **CICLO MAPS** (`/#mapas`) is the public map for neighbours. The public pages (landing, CICLO MAPS, detector) do not link to the management panel; staff open it directly at `/#gestion`. The **management panel** (`/#gestion`) is one window with a side menu for whoever runs the service: Overview (live figures, bins, pickup alerts, neighbour reports, the deposit → alert → pickup → BioCentre flow and weekly route savings), Routes and trucks, Containers, Collection (operator), BioCentre, Neighbour reports, Live scanner and Data & AI. Older links (`#contenedores`, `#operador`, `#centro`, `#rutas`, `#panel`, `#datos`) open the matching section. The bin screen (`/contenedor/…`, `/d/…`) and the phone camera (`#celular=…`) stay full screen. The earlier prototype screens (recyclers map, detector, camera, waste picker, ideas) are under "Other tools". On phones the side menu becomes a top bar that opens.

0. **CICLO MAPS (`#mapas`, for citizens)**: type an address, paste a Google Maps link or use your location, and see the collection service of your zone (days, time window, door-to-door or community containers), nearby containers and recycling points, and trucks. Every item shows its source, date and how verified it is (official, provisional, approximate, community, CICLO live, example, no data). Santa Cruz de la Sierra uses the municipal frequency notice of 9 July 2026 (issued during the diesel shortage, so marked provisional; the ring is estimated from the distance to the main square), EMACRUZ clean points and organics programme, and OpenStreetMap; Cochabamba uses the prototype's example calendar. Municipal trucks are shown as "no data" because there is no public GPS; no truck is drawn on CICLO MAPS without a real position (the landing page trucks are example routes, labelled as a simulation). Also: "What do I do with…?" guide, how CICLO works and live demo figures.
   - **Example truck routes (Santa Cruz)**: 8 invented routes (`src/data/rutasSantaCruz.json`, generated by `node scripts/generar-rutas-scz.mjs`) that follow real streets (OSRM over OpenStreetMap), with invented days, hours, vehicle type and community containers. A truck appears on the map only inside its time window and its position is computed from the schedule at constant speed; the page shows when it reaches your point ("on its way, ~25 min"). Everything is labelled **Simulated / Example**. A demo clock (now, Monday 09:30, Monday 20:15, ×30 speed) lets the jury see the trucks move.
   - **3D map**: the public map uses MapLibre with OpenFreeMap vector tiles: 3D buildings, example routes, animated 3D trucks with their route plate, and a 2D/3D toggle (2D by default on phones, lighter). If the vector style does not load, it falls back to plain OpenStreetMap tiles.
   - **Spanish / English**: an ES/EN switch in the top bar (and on each bin's screen) translates CICLO MAPS, the containers dashboard, operator, centre, bin screen and the Data & AI page. Spanish text is the key (`t('…')` in `src/i18n/idioma.js`, English in `src/i18n/en.js`); `src/i18n/en.test.js` fails if any text shown in those screens has no English version or loses a `{placeholder}`. The choice is saved in the browser. Not translated yet: Camera, Live panel and the older Map, Detector, Ideas and Waste picker screens.
   - **Neighbour reports**: report a full container, a dump or a missed pickup at the searched point; it appears on the map as "unverified".
1. **Map**: Bolivia → Cochabamba, with sample collectors (prices, pickup), public recycling places and animated example garbage trucks.
2. **Detector**: photo → AI suggests the material → a person confirms or corrects → separation steps and buyers.
3. **Pickup request**: sent to the collector view, which accepts or rejects it. No personal data is asked.
4. **Ideas**: composting, paper cat litter and reuse guides.
5. **Routes**: a one-screen dashboard with a tilted street map per municipality (Cercado, Colcapirhua, Quillacollo, Sacaba) that says which zones are collected each day, with ordered stops, simulated trucks, real recycling places and the estimated distance and diesel saved.

6. **Smart bins (simulated sensor)**: a phone lies under a small organic-waste bin with its screen up and lights it green, yellow or red by fill level (`/contenedor/REST-001`). An NFC tag stuck on the bin opens `/d/REST-001`: each tap records one deposit of a fixed weight. **The NFC tap stands in for the load cell we do not have yet.** At 80% the server opens one pickup alert (no duplicates while it stays full), the **Contenedores** dashboard updates live (map, alerts, kg) and "Marcar recogido" records the kg taken and resets the bin. Bins and places are examples. There are 10 example bins in Cochabamba (restaurants, a hotel, a school canteen and markets), each labelled with its id on the map (REST-001, MKT-002…).
   - **BioCentre (organic waste recovery centre)**: the example centre where routes start and end (formerly "composting centre"). Besides weighing accepted and rejected kg, it shows what organic waste becomes: compost and worm castings, biogas and energy, biol (liquid fertiliser), safe animal feed from black soldier fly larvae, soap and candles from used cooking oil, and fibres for handmade paper and natural building (`src/data/valorizacion.js`). The kg split between them is an example, labelled as such. The landing page shows the same six uses. A map and cards show **where the BioCentre takes each stream** and what each place does and produces: a biogas plant, a worm-composting farm, a community nursery, a black soldier fly larva farm, a soap workshop for used cooking oil, a fibre and natural-building workshop (all example businesses) and the real K’ara K’ara municipal landfill for rejected material.
   - **Fill simulation**: "Fill example bins" (`POST /api/demo/llenar`) adds deposits so the example bins reach different levels (several over 80%, some half full). REST-001 and REST-002 are left empty so they can be filled live with the NFC tag. The fills are ordinary deposits, so alerts open exactly as with a sensor.
   - **Create route with AI**: takes every bin waiting for pickup, picks the order (see the AI table below), asks OSRM for the street path (`POST /api/rutas/trazar`; straight dashed lines and estimated km if OSRM is offline), draws it on the map with numbered stops and animates a truck from the BioCentre through each stop and back. When it returns, "Record these pickups" empties those bins and closes their alerts.

7. **Pickup route → operator → compost centre**: the **Operador** view groups the bins waiting for pickup into one route from the centre and back (nearest neighbour + 2-opt; straight-line distance × 1.3 as a street estimate) and compares it with one round trip per bin. At each stop the operator takes a photo: AI and a colour rule both say whether the organic bin is contaminated, the operator confirms, and types the kg weighed. The **Centro** view records accepted and rejected kg. The dashboard keeps deposited, collected, received and rejected kg apart; nothing is counted as "recovered" until composting is documented.

   NFC demo: write the URL shown on each bin card (for example `http://<laptop-ip>:3001/d/REST-001`) to an NTAG213/215 tag with any NFC writer app. The phone must reach the laptop (same Wi-Fi).

Rebuild the data (needs internet): `node scripts/generar-rutas.mjs` and `node scripts/generar-lugares.mjs`.

## AI in the product

| Module | AI? | Why |
|---|---|---|
| Material detector | Yes: CLIP (`Xenova/clip-vit-base-patch32`, quantized), zero-shot, in the browser | Recognises materials from a photo without a server or API key. The photo never leaves the device. The model (about 154 MB) is downloaded on first use. |
| Control camera | Yes: OWL-ViT (`Xenova/owlvit-base-patch32`, quantized), zero-shot object detection, in a browser worker | Boxes each object in a camera frame or photo. Fixed rules (`src/lib/reglasLote.js`), not the model, decide what each lot type accepts and what is hazardous. A person can correct or remove every box. Accuracy not measured yet. The model (about 150 MB) is downloaded on first use and patched in the browser (`src/ai/parcheOwlvit.js`) because ONNX Runtime Web lacks one double-precision step. Needs localhost or https. |
| Live panel | Yes: D-FINE nano (`onnx-community/dfine_n_coco-ONNX`, 15 MB) on the laptop browser; OWL-ViT on demand | The phone is only the camera: it sends frames through the server to the laptop (`#panel`), kept in memory only. The fast model knows few COCO classes (no cardboard, bags, cans or batteries). Accuracy not measured yet. |
| Colour baseline | No | Decides the same test photos by average colour. It is the comparison point. |
| Contamination check on pickup photos | Yes: same CLIP model with "clean organic" vs "mixed with plastic" prompts, on the phone. Below 60% confidence it says "unsure". A person always confirms. | Compared on the same photos with a no-AI colour rule (share of white, blue and pink "plastic" pixels). The live tally (AI vs rule vs human) is shown on the dashboard; it is not yet the labelled evaluation. |
| Route ordering ("Create route with AI") | Classic AI search, not machine learning: nearest neighbour + 2-opt, fullest bins first when the 500 kg truck is full. The UI says so under the route. | A search solves a few stops reliably, runs instantly and can be explained; a language model would add cost and errors. |
| Map, price ranking, requests, guides | No | Deterministic data; AI would add errors without benefit. |

**Evaluation:** open Detector → "Evaluar el detector con fotos de prueba". Name each file by class (`pet_01.jpg`, `carton_02.jpg`) and export the CSV.
**Results:** pending, to be measured with real photos.

**Contamination check evaluation:** open "Datos e IA" → "Medir la revisión de contaminación". Name each photo `limpio_01.jpg` or `contaminado_01.jpg` and upload them; the photos are checked in the browser (nothing is uploaded) by CLIP and by the no-AI colour rule. It reports accuracy over all photos, accuracy when it decides, contaminated bins detected (recall), precision when it flags "contaminated", false alarms, how many it leaves to the person ("unsure", below 60%), both confusion matrices, average time per photo, and a CSV. The last result stays in that browser. Metrics: `src/lib/evaluarContaminacion.js` (tested). **Results:** pending: needs about 40 real labelled photos.

**Human oversight and errors:** below 60% confidence no option is preselected, and the person always confirms. If the model cannot load, the material is chosen by hand.

## Data and limits

**In the app:** the "Datos e IA" tab (`src/views/VistaDatos.jsx`, content in `src/data/transparencia.js`) explains in plain Spanish what each screen stores and for how long, which third-party services receive what, where each AI model runs and who makes the final call, what is not proven yet, and reference costs per container (estimated ranges, not quotes) with options for who pays.


- Collectors and their prices are **fictitious samples**.
- Recycling plants and shops are public places with approximate coordinates from open maps; hours and accepted materials must be confirmed on site.
- Collection zones, stops, the weekly calendar and all trucks are **examples or simulation**. There is no GPS and this is not the official schedule.
- Route savings compare the optimised order with visiting the same example stops in list order, not with a real municipal route. Assumptions (`src/data/zonas.js`): 0.5 L/km, Bs 9.8/L, 12 km/h, 4 min per stop.
- Street geometry and distances: OSRM public server over OpenStreetMap data, precomputed.
- Recycling plants, shops and containers on the route map: OpenStreetMap via Overpass (© OpenStreetMap contributors, ODbL), plus the public places above. Unnamed places are left out and no contact data is stored.
- Route map background: OpenFreeMap vector tiles, with OpenStreetMap raster tiles as fallback.
- 3D garbage truck: "garbage-truck" from Kenney's Car Kit, CC0 (`public/modelos/camion-basura/LICENSE-Kenney.txt`). Drawn with three.js inside the map: it follows the street, turns its front wheels in curves, leans slightly when turning and tilts on slopes (slope exaggerated ×2.5 so it is visible).
- Terrain for slopes: AWS Terrain Tiles (Mapzen terrarium encoding), shown with 1.4× exaggeration.
- The "collections per day" chart assumes earlier days were completed: it is an example, there is no history.
- Boundaries (lab-tecnosocial) are for reference only. Base map: OpenStreetMap contributors.
- Requests, published points and reviews are stored in a local SQLite file (`data/`, not in git). No personal data is asked: a request only has material, approximate kg and zone.

## AI usage declaration

- **AI coding tools used:** Claude Code (detector, control camera, views, pickup flow, route dashboard and README sections). _Team: add any other tool and review this list._
- **Designed by the team:** _to be completed (concept, screen sketch, ...)._
