# HTML to PDF Conversion Service

A lightweight REST API service built with **NestJS** and **Puppeteer** that converts raw HTML content into high-quality PDF documents. Supports custom page sizes, margins, orientation, and background rendering.

---

## Tech Stack

| Layer       | Technology                                 |
| ----------- | ------------------------------------------ |
| Framework   | [NestJS](https://nestjs.com/) v11          |
| PDF Engine  | [Puppeteer](https://pptr.dev/) v25 (headless Chrome) |
| Validation  | class-validator + class-transformer        |
| Runtime     | Node.js ≥ 20                               |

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

The server starts on **http://localhost:3000** by default. Override with the `PORT` environment variable:

```bash
PORT=8080 npm run start
```

---

## API Reference

### Health Check

```
GET /
```

**Response** — `200 OK` — `text/plain`

```
HTML to PDF Conversion Service is running.
```

---

### Generate PDF

```
POST /pdf/generate
Content-Type: application/json
```

Converts the supplied HTML string into a PDF document and returns it as a binary stream.

#### Request Body

| Field             | Type     | Required | Default      | Description                                                                                         |
| ----------------- | -------- | -------- | ------------ | --------------------------------------------------------------------------------------------------- |
| `html`            | `string` | **Yes**  | —            | Raw HTML content to render into a PDF.                                                              |
| `filename`        | `string` | No       | `document.pdf` | Suggested filename in the `Content-Disposition` header.                                            |
| `format`          | `string` | No       | `A4`         | Page size. Supported values: `Letter`, `Legal`, `Tabloid`, `Ledger`, `A0`–`A6`.                    |
| `landscape`       | `boolean`| No       | `false`      | Set to `true` for landscape orientation.                                                            |
| `printBackground` | `boolean`| No       | `true`       | Whether to print CSS background colors and images.                                                  |
| `margin`          | `object` | No       | `10mm` all   | Page margins. Each side (`top`, `right`, `bottom`, `left`) accepts a CSS length string (e.g. `20mm`, `1in`). |

#### Example — Minimal

```bash
curl -X POST http://localhost:3000/pdf/generate \
  -H "Content-Type: application/json" \
  -d '{"html": "<h1>Hello World</h1>"}' \
  --output hello.pdf
```

#### Example — Full Options

```bash
curl -X POST http://localhost:3000/pdf/generate \
  -H "Content-Type: application/json" \
  -d '{
    "html": "<html><body><h1>Invoice #1234</h1><p>Total: $99.00</p></body></html>",
    "filename": "invoice-1234.pdf",
    "format": "Letter",
    "landscape": false,
    "printBackground": true,
    "margin": {
      "top": "20mm",
      "right": "15mm",
      "bottom": "20mm",
      "left": "15mm"
    }
  }' \
  --output invoice.pdf
```

#### Success Response

| Header               | Value                                      |
| -------------------- | ------------------------------------------ |
| `Content-Type`       | `application/pdf`                          |
| `Content-Disposition`| `inline; filename="<filename>"`            |
| `Content-Length`      | Size in bytes                              |

**Body** — Raw PDF binary stream.

#### Error Responses

| Status | Condition                          |
| ------ | ---------------------------------- |
| `400`  | Missing or invalid `html` field    |
| `500`  | Chrome launch failure or rendering error |

---

## Docker Deployment

A multi-stage `Dockerfile` is included for Linux deployment. It installs system Chromium so you don't need to ship a Chrome binary.

```bash
# Build the image
docker build -t html-to-pdf .

# Run the container
docker run -p 3000:3000 html-to-pdf
```

To use a custom port inside the container:

```bash
docker run -p 8080:8080 -e PORT=8080 html-to-pdf
```

---

## Environment Variables

| Variable                       | Default | Description                                                                |
| ------------------------------ | ------- | -------------------------------------------------------------------------- |
| `PORT`                         | `3000`  | HTTP port the service listens on.                                          |
| `PUPPETEER_EXECUTABLE_PATH`    | —       | Absolute path to a Chrome/Chromium binary. Overrides all auto-detection.   |
| `PUPPETEER_SKIP_CHROMIUM_DOWNLOAD` | —   | Set to `true` to skip downloading Chrome during `npm install` (e.g. when using system Chromium in Docker). |

---

## Chrome Resolution Order

The service automatically locates a Chrome/Chromium executable using this priority:

1. **`PUPPETEER_EXECUTABLE_PATH`** environment variable
2. **Local `chrome/` directory** in the project root (populated by Puppeteer's postinstall)
3. **System install paths** — platform-aware (Windows: `Program Files`; Linux: `/usr/bin/chromium`, `/usr/bin/google-chrome`, etc.)

---

## Project Structure

```
html-to-pdf/
├── src/
│   ├── main.ts                  # Application bootstrap & global pipes
│   ├── app.module.ts            # Root module
│   ├── app.controller.ts        # Route handlers (GET /, POST /pdf/generate)
│   ├── app.service.ts           # PDF generation logic & Chrome resolution
│   └── dto/
│       └── generate-pdf.dto.ts  # Request validation DTOs
├── test/                        # E2E tests
├── Dockerfile                   # Multi-stage Docker build for Linux
├── .dockerignore
├── package.json
└── tsconfig.json
```

---

## Scripts

| Script              | Description                              |
| ------------------- | ---------------------------------------- |
| `npm run start`     | Start the application                    |
| `npm run start:dev` | Start in watch mode (hot-reload)         |
| `npm run start:prod`| Start the production build               |
| `npm run build`     | Compile TypeScript to `dist/`            |
| `npm run lint`      | Lint and auto-fix with ESLint            |
| `npm run test`      | Run unit tests                           |
| `npm run test:e2e`  | Run end-to-end tests                     |
| `npm run test:cov`  | Run tests with coverage report           |

---

## License

This project is [UNLICENSED](LICENSE).
