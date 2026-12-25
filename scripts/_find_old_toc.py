import re
content = open('public/assets/app.js', encoding='utf-8').read()

# Find the old TOC block
idx = content.find("'sec-' + i")
print('Old TOC code at:', idx)
# Show surrounding context
start = max(0, idx - 500)
end = min(len(content), idx + 500)
print('Context:')
print(content[start:end])
