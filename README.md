# StockLite

A single-page inventory entry form for the Woolpack Solutions practical assessment.

## Run locally

Use Node.js 24.20 or newer. The app uses built-in modules, so no package installation, credentials or separate database service is required.

1. Extract the archive and open a terminal in the StockLite folder containing package.json.
2. Run `node --test` to run the automated checks.
3. Run `node server.js` and open http://127.0.0.1:3100 in a browser.
4. Press Ctrl+C to stop. Restarting keeps the data in stock.sqlite.

## How it works

The browser trims the name and checks that the quantity contains decimal digits. Both the form and server use validate.js. The API validates independently because an HTTP client can bypass the form. The server binds the values to SQLite placeholders and returns the saved row. The interface inserts names as plain text.

POST /api/items accepts application/json up to 16 KiB. Example body

    {"name":"  USB-C cable  ","quantity":3}

A successful request returns HTTP 201 with id, name, quantity and created_at (UTC). Invalid data returns 400 with field errors. The quantity must be a positive, safe JavaScript integer. Numeric strings are rejected by the API. GET /api/items returns the five newest entries. Each submission creates a separate record, even when names match. This is a local single-user exercise.

## AI assistance and verification

OpenAI ChatGPT (Codex) generated the interface, server, SQL, automated tests and documentation and ran the checks. The tests exercise the HTTP routes with isolated databases, including invalid input, malformed requests, literal storage of SQL-like text, recent entries, persistence across a restart and delivery of the frontend files. These checks do not cover visual layout or browser interactions.

## Manual browser checklist

- Submit a spaces-only name and check for a name error.
- Try 0, -2 and 1.5. Each should show a quantity error without adding a row.
- Enter USB-C cable with surrounding spaces and quantity 3. Check the success message, new row and reset form.
- Reload the page and confirm the row remains.
- At a narrow phone width, check that all controls fit and the quantity buttons work.
