from flask import Flask, jsonify, render_template, request
import requests
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
import os
import json
import time
from datetime import datetime, timezone

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_FILE = "releases_cache.json"
CACHE_DURATION_SECS = 3600  # Cache for 1 hour

def parse_feed_xml(xml_content):
    """
    Parses the Atom XML feed content, splits daily entries into individual release notes,
    and returns a structured list of items.
    """
    try:
        root = ET.fromstring(xml_content)
    except ET.ParseError as e:
        print(f"XML Parse Error: {e}")
        return []

    # Atom namespace
    namespace = ""
    if root.tag.startswith("{"):
        namespace = root.tag.split("}")[0] + "}"
        
    entries = root.findall(f"{namespace}entry")
    parsed_items = []
    
    for entry in entries:
        title = entry.find(f"{namespace}title").text  # Date string, e.g. "June 15, 2026"
        entry_id = entry.find(f"{namespace}id").text
        updated = entry.find(f"{namespace}updated").text
        link_el = entry.find(f"{namespace}link")
        link = link_el.attrib.get('href', '') if link_el is not None else ''
        
        content_el = entry.find(f"{namespace}content")
        if content_el is None or not content_el.text:
            continue
            
        soup = BeautifulSoup(content_el.text, 'html.parser')
        
        current_type = None
        current_elements = []
        sub_index = 0
        
        # Helper to save a single parsed note
        def add_item(type_name, elements, idx):
            html_content = "".join(str(el) for el in elements).strip()
            # Clean up trailing/leading whitespace and newlines
            clean_html = re_clean_spaces(html_content)
            text_content = BeautifulSoup(clean_html, 'html.parser').get_text().strip()
            
            # Make sure we don't add empty items
            if not text_content:
                return
                
            parsed_items.append({
                'id': f"{entry_id}_sub_{idx}",
                'parent_id': entry_id,
                'date': title,
                'updated': updated,
                'link': link,
                'type': type_name,
                'html': clean_html,
                'text': text_content
            })

        for child in soup.contents:
            if child.name == 'h3':
                if current_type:
                    add_item(current_type, current_elements, sub_index)
                    sub_index += 1
                current_type = child.get_text().strip()
                current_elements = []
            else:
                if current_type:
                    current_elements.append(child)
                else:
                    # Content before first h3, we can skip or treat as "Update"
                    pass
                    
        # Add the final item
        if current_type:
            add_item(current_type, current_elements, sub_index)
            
    return parsed_items

def re_clean_spaces(html_str):
    # Simply format spacing in links and remove double-newlines if any
    return html_str.replace('\n', ' ').replace('  ', ' ')

def get_releases(force_refresh=False):
    """
    Fetches releases, using cache if available and not expired (unless force_refresh is True).
    """
    now = time.time()
    use_cache = False
    
    if not force_refresh and os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, 'r') as f:
                cache_data = json.load(f)
            cached_time = cache_data.get('timestamp', 0)
            if now - cached_time < CACHE_DURATION_SECS:
                use_cache = True
        except Exception as e:
            print(f"Error reading cache: {e}")
            
    if use_cache:
        print("Serving from cache")
        return cache_data['items'], "cache", cache_data['updated_at']
        
    print("Fetching live feed")
    try:
        response = requests.get(FEED_URL, timeout=10)
        response.raise_for_status()
        xml_content = response.content
        items = parse_feed_xml(xml_content)
        
        # Save to cache
        updated_at_str = datetime.now(timezone.utc).isoformat()
        cache_data = {
            'timestamp': now,
            'updated_at': updated_at_str,
            'items': items
        }
        with open(CACHE_FILE, 'w') as f:
            json.dump(cache_data, f)
            
        return items, "live", updated_at_str
    except Exception as e:
        print(f"Error fetching live feed: {e}")
        # If live fetch fails but we have cache, fall back to cache even if expired
        if os.path.exists(CACHE_FILE):
            try:
                with open(CACHE_FILE, 'r') as f:
                    cache_data = json.load(f)
                print("Fallback to expired cache after live fetch error")
                return cache_data['items'], "fallback_cache", cache_data['updated_at']
            except Exception as cache_err:
                print(f"Error reading fallback cache: {cache_err}")
        raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def api_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        items, source, updated_at = get_releases(force_refresh=force_refresh)
        return jsonify({
            'status': 'success',
            'source': source,
            'updated_at': updated_at,
            'items': items
        })
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5001)
