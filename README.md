# BigQuery Release Pulse

A premium, fast, and gorgeous web application built with Python Flask and plain vanilla HTML, JavaScript, and CSS that fetches BigQuery release notes from the official feed and presents them dynamically.

## Features

- **Real-Time Parsing & Caching**: Fetches the official Google BigQuery release notes RSS feed, parses the XML, and breaks down daily entry packages into separate, individual release note cards (e.g. distinguishing Features, Issues, Changes, Deprecations, and Resolved states).
- **Intelligent Local Caching**: Minimizes feed reload latency by caching results inside `releases_cache.json` for 1 hour. Users can trigger an instant hard refresh using the Refresh button.
- **Modern Premium Theme**: Styled with a dark glassmorphic UI, smooth CSS transitions, glowing background nodes, clean typography (Inter & Outfit fonts), and tailored brand-color tags.
- **Dynamic Controls**: Includes instant client-side full-text search and type-based filtering chips (Features, Issues, Deprecations, etc.).
- **Social Sharing Integration (X/Twitter)**: Click "Tweet Update" on any card to bring up a custom glassmorphism modal with:
  - An editable text area pre-populated with a structured update summary.
  - A live character counter that correctly handles Twitter's 23-character link shortening (t.co link standard).
  - An **Auto-Optimize Length** utility that automatically shrinks the text to exactly fit the 280-character limit if it overflows.
  - Quick post integration via Twitter Web Intents.

## Installation & Running

This project uses `uv` for python environment and dependency management to prevent global package pollution.

### 1. Prerequisites
Make sure you have `uv` installed. If you don't, you can install it using homebrew:
```bash
brew install uv
```

### 2. Set Up Virtual Environment & Dependencies
Initialize the virtual environment and install the required libraries (`Flask`, `requests`, and `beautifulsoup4`):
```bash
uv venv
uv pip install flask requests beautifulsoup4
```

### 3. Run the Flask Server
Activate the environment and start the development server:
```bash
source .venv/bin/activate
python app.py
```
The server will start on [http://localhost:5001](http://localhost:5001).

## Project Structure

- [app.py](file:///Users/shok/Documents/16-Antigravity/agy-cli-projects/bq-releases-notes/app.py) - Flask server containing Atom feed parsing, extraction, caching, and API endpoint.
- [templates/index.html](file:///Users/shok/Documents/16-Antigravity/agy-cli-projects/bq-releases-notes/templates/index.html) - Application frontend markup, SVG icons, and modal interfaces.
- [static/css/style.css](file:///Users/shok/Documents/16-Antigravity/agy-cli-projects/bq-releases-notes/static/css/style.css) - Modern dark-mode styling, glassmorphism filters, cards, and layouts.
- [static/js/main.js](file:///Users/shok/Documents/16-Antigravity/agy-cli-projects/bq-releases-notes/static/js/main.js) - Client-side state, AJAX requests, filter/search logic, and tweet character handling.
