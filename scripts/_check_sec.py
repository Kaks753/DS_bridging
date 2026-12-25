import re
content = open('public/assets/app.js', encoding='utf-8').read()

# Find all 'sec-' occurrences
for m in re.finditer(r'sec-', content):
    print('Found at:', m.start())
    print(content[max(0,m.start()-50):m.start()+100])
    print('---')
