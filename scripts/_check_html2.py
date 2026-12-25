import re
content = open('public/lessons/04-eda-visualization.html', encoding='utf-8').read()
# Check for TOC links in HTML
links = re.findall(r'href="#([a-zA-Z0-9-]+)"', content)
print('All anchor links:', links[:20])
# Check for h2 with id
h2s = re.findall(r'<h2[^>]*id="([^"]*)"', content)
print('H2 IDs in HTML:', h2s[:15])
