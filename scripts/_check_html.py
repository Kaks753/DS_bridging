import re
content = open('public/lessons/04-eda-visualization.html', encoding='utf-8').read()
# Check for TOC links in HTML
links = re.findall(r'href="#(sec-\d+|[a-z0-9-]+)"', content)
print('TOC-like links in HTML:', links[:15])
print('Has sec-0:', 'sec-0' in content)
print('Has toc-link:', 'toc-link' in content)
print('Has toc-list:', 'toc-list' in content)
# Check for script src
scripts = re.findall(r'<script src="([^"]+)"', content)
print('Scripts:', scripts)
