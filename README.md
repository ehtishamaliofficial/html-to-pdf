# HTML to PDF Conversion Service

A production-grade REST API service built with **NestJS** and **Puppeteer** that converts raw HTML content into high-quality PDF documents and screenshot images. Features a singleton browser pool for performance, structured JSON logging, header/footer support, and cross-platform Chrome resolution.

---

## Tech Stack

| Layer        | Technology                                          |
| ------------ | --------------------------------------------------- |
| Framework    | [NestJS](https://nestjs.com/) v11                   |
| PDF Engine   | [Puppeteer](https://pptr.dev/) v25 (headless Chrome)|
| Validation   | class-validator + class-transformer                 |
| Runtime      | Node.js ≥ 20                                        |

---

## Architecture Highlights

- **Browser Pool** — Singleton Chrome instance reused across requests (no 2–4s cold-start per PDF)
- **Auto-Recovery** — Chrome is automatically relaunched if it crashes
- **Structured Logging** — JSON log output for production observability (CloudWatch, Datadog, ELK)
- **Global Exception Filter** — Consistent JSON error responses with status, message, timestamp, and path
- **Request Guards** — 5 MB payload limit, 30s render timeout
- **CORS Enabled** — Browser-based consumers supported out of the box
- **Graceful Shutdown** — Chrome processes cleaned up on `SIGTERM` / `SIGINT`

---

## Prerequisites

- **Node.js** ≥ 20
- **npm** ≥ 9
- **Google Chrome / Chromium** installed on the host machine, _or_ use the bundled Chromium downloaded by Puppeteer during `npm install`.

---

## Installation

```bash
# Clone the repository
git clone https://github.com/ehtishamaliofficial/html-to-pdf.git
cd html-to-pdf

# Install dependencies (Puppeteer will download a local Chrome binary automatically)
npm install
```

---

## Running the Service

```bash
# Development (watch mode)
npm run start:dev

# Production
npm run build
npm run start:prod
```

The server starts on **http://localhost:3000/api/v1** by default. Override with the `PORT` environment variable:

```bash
PORT=8080 npm run start
```

---

## API Reference

All endpoints are prefixed with `/api/v1`.

---

### Health Check

```
GET /api/v1/health
```

Returns JSON with service status, uptime, Chrome connection health, and memory usage.

**Response** — `200 OK`

```json
{
  "status": "ok",
  "uptime": 3600,
  "chrome": { "connected": true },
  "memory": {
    "rss": "85.2 MB",
    "heapUsed": "42.1 MB",
    "heapTotal": "65.0 MB"
  },
  "timestamp": "2026-07-22T19:00:00.000Z"
}
```

---

### Generate PDF

```
POST /api/v1/pdf/generate
Content-Type: application/json
```

Converts the supplied HTML string into a PDF document and returns it as a binary stream.

#### Request Body

| Field                 | Type      | Required | Default        | Description                                                                 |
| --------------------- | --------- | -------- | -------------- | --------------------------------------------------------------------------- |
| `html`                | `string`  | **Yes**  | —              | Raw HTML content to render into a PDF.                                      |
| `filename`            | `string`  | No       | `document.pdf` | Suggested filename in the `Content-Disposition` header.                     |
| `format`              | `string`  | No       | `A4`           | Page size: `Letter`, `Legal`, `Tabloid`, `Ledger`, `A0`–`A6`.              |
| `landscape`           | `boolean` | No       | `false`        | Set to `true` for landscape orientation.                                    |
| `printBackground`     | `boolean` | No       | `true`         | Whether to print CSS background colors and images.                          |
| `margin`              | `object`  | No       | `10mm` all     | Page margins (`top`, `right`, `bottom`, `left` as CSS length strings).      |
| `headerTemplate`      | `string`  | No       | —              | HTML template for page headers. Supports `pageNumber`, `totalPages`, etc.   |
| `footerTemplate`      | `string`  | No       | —              | HTML template for page footers.                                             |
| `displayHeaderFooter` | `boolean` | No       | Auto           | Auto-enabled when a template is provided.                                   |
| `scale`               | `number`  | No       | `1`            | Page scale factor (`0.1` – `2.0`).                                          |
| `pageRanges`          | `string`  | No       | `""` (all)     | Pages to print, e.g. `"1-3, 5"`.                                           |
| `width`               | `string`  | No       | —              | Custom page width (CSS length). Overrides `format`.                         |
| `height`              | `string`  | No       | —              | Custom page height (CSS length). Overrides `format`.                        |

#### Example — Minimal

```bash
curl -X POST http://localhost:3000/api/v1/pdf/generate \
  -H "Content-Type: application/json" \
  -d '{"html": "<h1>Hello World</h1>"}' \
  --output hello.pdf
```

#### Example — Full Options with Header & Footer

```bash
curl -X POST http://localhost:3000/api/v1/pdf/generate \
  -H "Content-Type: application/json" \
  -d '{
    "html": "<html><body><h1>Invoice #1234</h1><p>Total: $99.00</p></body></html>",
    "filename": "invoice-1234.pdf",
    "format": "Letter",
    "landscape": false,
    "printBackground": true,
    "margin": { "top": "20mm", "right": "15mm", "bottom": "20mm", "left": "15mm" },
    "headerTemplate": "<div style=\"font-size:10px;width:100%;text-align:center;\"><span class=\"pageNumber\"></span>/<span class=\"totalPages\"></span></div>",
    "footerTemplate": "<div style=\"font-size:8px;width:100%;text-align:center;\">Confidential</div>",
    "scale": 0.9,
    "pageRanges": "1-3"
  }' \
  --output invoice.pdf
```

#### Success Response

| Header                | Value                           |
| --------------------- | ------------------------------- |
| `Content-Type`        | `application/pdf`               |
| `Content-Disposition` | `inline; filename="<filename>"` |
| `Content-Length`       | Size in bytes                   |

**Body** — Raw PDF binary stream.

---

### Generate Screenshot

```
POST /api/v1/screenshot/generate
Content-Type: application/json
```

Renders the supplied HTML and captures a screenshot image.

#### Request Body

| Field      | Type      | Required | Default          | Description                                              |
| ---------- | --------- | -------- | ---------------- | -------------------------------------------------------- |
| `html`     | `string`  | **Yes**  | —                | Raw HTML content to render.                              |
| `filename` | `string`  | No       | `screenshot.png` | Suggested download filename.                             |
| `width`    | `number`  | No       | `1280`           | Viewport width in pixels (1–7680).                       |
| `height`   | `number`  | No       | `720`            | Viewport height in pixels (1–4320).                      |
| `type`     | `string`  | No       | `png`            | Output format: `png`, `jpeg`, or `webp`.                 |
| `quality`  | `number`  | No       | `80`             | Image quality (1–100). Only for JPEG/WebP.               |
| `fullPage` | `boolean` | No       | `false`          | Capture the full scrollable page.                        |

#### Example — PNG Screenshot

```bash
curl -X POST http://localhost:3000/api/v1/screenshot/generate \
  -H "Content-Type: application/json" \
  -d '{"html": "<h1>Hello World</h1>", "width": 1920, "height": 1080}' \
  --output screenshot.png
```

#### Example — Full-Page JPEG

```bash
curl -X POST http://localhost:3000/api/v1/screenshot/generate \
  -H "Content-Type: application/json" \
  -d '{
    "html": "<html><body style=\"height:3000px\"><h1>Tall Page</h1></body></html>",
    "type": "jpeg",
    "quality": 90,
    "fullPage": true,
    "filename": "full-page.jpg"
  }' \
  --output full-page.jpg
```

---

### Error Responses

All errors return a consistent JSON structure:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "html content must not be empty",
  "timestamp": "2026-07-22T19:00:00.000Z",
  "path": "/api/v1/pdf/generate"
}
```

| Status | Condition                                 |
| ------ | ----------------------------------------- |
| `400`  | Missing or invalid request fields         |
| `413`  | Request body exceeds 5 MB                 |
| `500`  | Chrome launch failure or rendering error  |

---

## Docker Deployment

A multi-stage `Dockerfile` is included for Linux deployment. It installs system Chromium so you don't need to ship a Chrome binary.

```bash
# Build the image
docker build -t html-to-pdf .

# Run the container
docker run -p 3000:3000 html-to-pdf
```

To use a custom port:

```bash
docker run -p 8080:8080 -e PORT=8080 html-to-pdf
```

---

## Environment Variables

| Variable                           | Default | Description                                                              |
| ---------------------------------- | ------- | ------------------------------------------------------------------------ |
| `PORT`                             | `3000`  | HTTP port the service listens on.                                        |
| `PUPPETEER_EXECUTABLE_PATH`        | —       | Absolute path to Chrome/Chromium. Overrides all auto-detection.          |
| `PUPPETEER_SKIP_CHROMIUM_DOWNLOAD` | —       | Set to `true` to skip Chrome download during `npm install` (e.g. Docker).|

---

## Chrome Resolution Order

The service automatically locates a Chrome/Chromium executable using this priority:

1. **`PUPPETEER_EXECUTABLE_PATH`** environment variable
2. **Local `chrome/` directory** in the project root (populated by Puppeteer's postinstall)
3. **System install paths** — platform-aware (Windows: `Program Files`; Linux: `/usr/bin/chromium`, etc.)

---

## Project Structure

```
html-to-pdf/
├── src/
│   ├── main.ts                           # Bootstrap: prefix, CORS, pipes, filters, shutdown
│   ├── app.module.ts                     # Root module
│   ├── app.controller.ts                 # Routes: health, PDF, screenshot
│   ├── app.service.ts                    # PDF & screenshot generation logic
│   ├── dto/
│   │   ├── generate-pdf.dto.ts           # PDF request validation DTO
│   │   └── generate-screenshot.dto.ts    # Screenshot request validation DTO
│   ├── filters/
│   │   └── http-exception.filter.ts      # Global exception filter
│   └── services/
│       ├── browser-pool.service.ts       # Singleton Chrome browser pool
│       └── logger.service.ts             # Structured JSON logger
├── test/                                 # E2E tests
├── Dockerfile                            # Multi-stage Docker build for Linux
├── .dockerignore
├── package.json
└── tsconfig.json
```

---

## Scripts

| Script              | Description                      |
| ------------------- | -------------------------------- |
| `npm run start`     | Start the application            |
| `npm run start:dev` | Start in watch mode (hot-reload) |
| `npm run start:prod`| Start the production build       |
| `npm run build`     | Compile TypeScript to `dist/`    |
| `npm run lint`      | Lint and auto-fix with ESLint    |
| `npm run test`      | Run unit tests                   |
| `npm run test:e2e`  | Run end-to-end tests             |
| `npm run test:cov`  | Run tests with coverage report   |

---

## License

This project is [UNLICENSED](LICENSE).
