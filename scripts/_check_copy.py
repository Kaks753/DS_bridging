content = open('public/lessons/04-eda-visualization.html', encoding='utf-8').read()
print('codecell count:', content.count('class="codecell"'))
print('codecell-runner count:', content.count('codecell-runner'))
print('copy-btn count:', content.count('copy-btn'))
