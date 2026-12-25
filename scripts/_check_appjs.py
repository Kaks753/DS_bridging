import re
content = open('public/assets/app.js', encoding='utf-8').read()

# Search for the old TOC code pattern
matches = re.findall(r'section-" \+ i', content)
print('Old code pattern found:', len(matches))
print('section- anywhere:', content.count('section-'))
print('sec- anywhere:', content.count('sec-'))

# Check all occurrences of 'tocContainer'
positions = [m.start() for m in re.finditer(r'tocContainer', content)]
print('tocContainer positions:', positions)

# Check the full TOC block
toc_idx = content.find('tocContainer')
if toc_idx >= 0:
    # Find the end of the TOC block
    end_idx = content.find('}', toc_idx + 100)
    # Search for the closing brace
    print('\nCode around first tocContainer:')
    print(content[toc_idx-50:toc_idx+800])
