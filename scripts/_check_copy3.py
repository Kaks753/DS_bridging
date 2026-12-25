content = open('public/lessons/04-eda-visualization.html', encoding='utf-8').read()
import re
outputs = re.findall(r'run-output[^"]*', content)
print('run-output patterns (first 5 unique):', list(set(outputs))[:5])
hashes = re.findall(r'data-hash="([^"]+)"', content)
print('hashes (first 5):', hashes[:5])
for h in hashes[:3]:
    print('  hash ' + h + ' in output IDs:', 'run-output-' + h in content)
print('codecell count:', content.count('class="codecell"'))
print('codecell-runner count:', content.count('codecell-runner'))
print('copy-btn count in HTML (0 = added by JS):', content.count('copy-btn'))
print('run-btn count:', content.count('run-btn'))
