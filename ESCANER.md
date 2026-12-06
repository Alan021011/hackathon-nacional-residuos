# Scanner con la cámara del celular (guía rápida)

La compu hace el análisis con IA y muestra el panel. El celular solo hace de cámara. Las fotos no se suben a ningún servidor ni se guardan: quedan en memoria.

## Qué necesitas (una sola vez)

1. **Node.js 20 o más nuevo**: https://nodejs.org
2. **cloudflared** (crea el enlace https que necesita la cámara del celular):
   ```powershell
   winget install Cloudflare.cloudflared
   ```
   Cierra y vuelve a abrir la terminal después de instalarlo.
3. **Internet** la primera vez: los modelos de IA se descargan solos desde Hugging Face (unos 15 MB el rápido y unos 150 MB el detallado) y quedan guardados en el navegador.
4. **Chrome o Edge** actualizado en la compu.

## Cada vez que lo uses

En la carpeta del proyecto:

```powershell
git pull
npm run escaner
```

Eso compila la web, enciende el panel, crea el enlace público y abre `http://localhost:5444/#panel`.

1. En el panel verás un **código QR**. Escanéalo con el celular.
2. En el celular toca **"Usar este celular como cámara"** y acepta el permiso.
3. Elige arriba el **lote** (Orgánico de mercado, Reciclables secos, Solo botellas, Papel y cartón).
4. Muestra el objeto a la cámara. El panel dice si **puede pasar o no**, y el celular también lo muestra y vibra si algo no puede pasar.
5. Al lado del video queda el **registro** con una captura de cada objeto que no debería estar.

Para apagar todo: **Ctrl+C** en la ventana.

Para probar **solo en la compu**, sin celular y sin cloudflared: `npm run escaner -- -SinTunel`.

## Si algo falla

| Problema | Qué hacer |
|---|---|
| **No aparece el código QR** | El QR sale cuando hay un enlace público. Arranca con `npm run escaner` (crea el túnel y deja el enlace listo). Si lo arrancaste con `npm run dev` o `npm start`, enciende el túnel aparte (`cloudflared tunnel --url http://127.0.0.1:3001`; en dev, al puerto 5173). El panel sigue buscando solo cada 3 segundos. Si ya tienes el enlace https, **pégalo en el cuadro "Crear QR"** del panel. |
| "Cloudflare no creó el enlace" (error 429) | Espera un minuto y repite. Es un límite de los enlaces gratuitos. |
| El enlace deja de abrir en el celular | El enlace gratuito se cae a veces. Cierra con Ctrl+C y vuelve a correr `npm run escaner`; el QR nuevo trae un enlace nuevo. |
| El celular dice "Sin conexión con la compu" | Recarga el panel y vuelve a escanear el QR. |
| El video va con tirones | Conecta la compu al **punto de acceso (hotspot) del celular**: así el video va directo. Apaga la casilla "Buscar comida, latas…" si la compu es lenta. |
| El puerto 5444 está ocupado | Es normal si ya lo encendiste: el script usa el panel que ya está. |
| Otro puerto | `npm run escaner -- -Puerto 5555` |

## Qué modelos usa

- **D-FINE nano** (`onnx-community/dfine_n_coco-ONNX`): video en tiempo real.
- **OWL-ViT** (`Xenova/owlvit-base-patch32`): busca comida, latas, cartón, bolsas, pilas y más, y hace el "Análisis detallado".
- **CLIP** (`Xenova/clip-vit-base-patch32`): revisión de contaminación en fotos.

Las reglas de qué puede pasar en cada lote son **fijas** (`src/lib/reglasLote.js`), no las decide la IA. La IA puede equivocarse: quien clasifica confirma a simple vista.
