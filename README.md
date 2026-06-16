# BigQuery Release Pulse

A premium, fast, and gorgeous web dashboard built with **Python/Flask** and plain vanilla **HTML/CSS/JS** that fetches, caches, structures, and displays the latest Google BigQuery release notes.

---

## 🚀 Key Features

1. **Granular Release Note Deconstruction**: BigQuery's feed aggregates updates daily. This app parses and breaks down those daily entry logs into individual, categorized cards (e.g. `Feature`, `Change`, `Deprecation`, `Resolved`, and `Issue`).
2. **Hybrid Local Caching**: Leverages a local JSON cache ([releases_cache.json](file:///Users/shok/Documents/16-Antigravity/agy-cli-projects/bq-releases-notes/releases_cache.json)) for 1 hour to ensure instant page load speeds. Includes a live fallback cache in case of upstream network errors.
3. **Interactive Filter Chips & Instant Search**: Highly responsive client-side full-text search and tab-based filters.
4. **X (Twitter) Integration Modal**:
   - Compiles a summary and hashtags.
   - Calculates character limits according to Twitter's standard `t.co` link count (where links are resolved to 23 characters).
   - Features a one-click **Auto-Optimize Length** tool that automatically trims descriptions down to fit within the 280-character limit.
5. **Copy to Clipboard Utility**: A "Copy" button on every release card to instantly grab the plain-text description for quick sharing.
6. **Export Filtered Releases to CSV**: A dedicated button in the controls toolbar that compiles and downloads the currently active/filtered releases as a standard CSV file.
7. **Light/Dark Mode Toggle**: A header-placed switch button that dynamically overrides root color variables for a seamless dark-to-light transition, with persistence saved in `localStorage`.

---

## 📂 Project Structure

- [app.py](file:///Users/shok/Documents/16-Antigravity/agy-cli-projects/bq-releases-notes/app.py): The Flask backend containing XML atom feed parsing, caching, and API routing.
- [templates/index.html](file:///Users/shok/Documents/16-Antigravity/agy-cli-projects/bq-releases-notes/templates/index.html): The main web page UI structure.
- [static/js/main.js](file:///Users/shok/Documents/16-Antigravity/agy-cli-projects/bq-releases-notes/static/js/main.js): Frontend state management, dynamic HTML rendering, filtering, search, and composer logic.
- [static/css/style.css](file:///Users/shok/Documents/16-Antigravity/agy-cli-projects/bq-releases-notes/static/css/style.css): Custom CSS providing a modern, premium dark UI with glassmorphism panels.

---

## 🛠️ Installation & Setup

This project uses `uv` for python environment and dependency management.

### 1. Prerequisites
Make sure you have `uv` installed. If not, install it via Homebrew:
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

---

## 🔌 API Endpoints

### 1. Web Page UI
* **Route**: `GET /`
* **Controller**: [index](file:///Users/shok/Documents/16-Antigravity/agy-cli-projects/bq-releases-notes/app.py#L150)
* **Response**: Serves [templates/index.html](file:///Users/shok/Documents/16-Antigravity/agy-cli-projects/bq-releases-notes/templates/index.html).

### 2. Fetch Release Notes API
* **Route**: `GET /api/releases`
* **Controller**: [api_releases](file:///Users/shok/Documents/16-Antigravity/agy-cli-projects/bq-releases-notes/app.py#L154)
* **Query Parameters**:
  - `refresh=true` (Optional): Forces a live sync from Google's XML feed, bypassing the cache.
* **Sample Response (Success)**:
```json
{
  "status": "success",
  "source": "live",
  "updated_at": "2026-06-16T06:21:09.123456Z",
  "items": [
    {
      "id": "tag:google.com,2010:bigquery-release-note-sub-0",
      "parent_id": "tag:google.com,2010:bigquery-release-note",
      "date": "June 15, 2026",
      "updated": "2026-06-15T18:00:00Z",
      "link": "https://cloud.google.com/bigquery/docs/release-notes",
      "type": "Feature",
      "html": "<span>BigQuery now supports new SQL functions...</span>",
      "text": "BigQuery now supports new SQL functions..."
    }
  ]
}
```
