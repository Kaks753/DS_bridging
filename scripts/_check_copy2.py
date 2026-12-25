content = open('public/lessons/04-eda-visualization.html', encoding='utf-8').read()
print('codecell count:', content.count('class="codecell"'))
print('codecell-runner count:', content.count('codecell-runner'))
print('run-btn count:', content.count('run-btn'))
print('run-output count:', content.count('run-output'))
# Verify data-hash matches run-output IDs
import re
hashes = re.findall(r'data-hash="([^"]+)"', content)
output_ids = re.findall(r'run-output-([a-f0-9]+)', content)
print('hashes:', hashes[:3])
print('output IDs:', output_ids[:3])
print('Match:', set(hashes) == set(output_ids))
