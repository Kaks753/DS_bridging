html = open('public/lessons/04-eda-visualization.html', 'r', encoding='utf-8').read()
import re
ids = re.findall(r'id="([^"]*sec[^"]*)"', html)
print('IDs with sec:', ids[:10])
# Also check for h2 ids
h2_ids = re.findall(r'<h2[^>]*id="([^"]*)"', html)
print('H2 IDs:', h2_ids[:10])
