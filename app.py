from flask import Flask, render_template, jsonify
import xml.etree.ElementTree as ET
import urllib.request
import re
import html

app = Flask(__name__)

# Namespaces for Atom feed
NS = {'atom': 'http://www.w3.org/2005/Atom'}

def clean_html_tags(text):
    """Simple helper to strip HTML tags for plain text search or description."""
    clean = re.compile('<.*?>')
    return html.unescape(re.sub(clean, '', text))

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    try:
        req = urllib.request.Request(
            url, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
        
        root = ET.fromstring(xml_data)
        
        entries = []
        for entry in root.findall('atom:entry', NS):
            title = entry.find('atom:title', NS).text  # Typically the date, e.g., "June 15, 2026"
            updated = entry.find('atom:updated', NS).text
            
            # Extract link
            link_elem = entry.find('atom:link[@rel="alternate"]', NS)
            link = link_elem.attrib.get('href') if link_elem is not None else ""
            
            # Content HTML
            content_elem = entry.find('atom:content', NS)
            content_html = content_elem.text if content_elem is not None else ""
            
            # Split the entry content by <h3> headers
            parts = re.split(r'(?i)<h3>', content_html)
            
            if len(parts) <= 1:
                # Fallback if there are no <h3> tags
                plain_body = clean_html_tags(content_html)
                entries.append({
                    'date': title,
                    'category': 'Update',
                    'body': content_html,
                    'plain_body': plain_body,
                    'link': link
                })
            else:
                for part in parts[1:]:
                    subparts = part.split('</h3>', 1)
                    if len(subparts) == 2:
                        category = subparts[0].strip()
                        body = subparts[1].strip()
                        plain_body = clean_html_tags(body)
                        entries.append({
                            'date': title,
                            'category': category,
                            'body': body,
                            'plain_body': plain_body,
                            'link': link
                        })
                        
        return jsonify({
            'success': True,
            'releases': entries
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
