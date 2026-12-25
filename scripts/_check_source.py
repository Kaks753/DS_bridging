html = open('public/lessons/04-eda-visualization.html', 'r', encoding='utf-8').read()
import re
# Check if sec-0 appears anywhere in the HTML
if 'sec-0' in html:
    print('sec-0 FOUND in HTML')
    idx = html.find('sec-0')
    print(html[max(0,idx-100):idx+200])
else:
    print('sec-0 NOT in HTML')
# Check for h2 ids
h2_ids = re.findall(r'<h2[^>]*id="([^"]*)"', html)
print('H2 IDs in HTML:', h2_ids[:10])
# Check app.js for the old code
js = open('public/assets/app.js', 'r', encoding='utf-8').read()
print('Old code in JS:', 'section-' in js or 'sec-' in js)
