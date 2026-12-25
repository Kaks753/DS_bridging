import asyncio
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        ctx = await browser.new_context(viewport={'width': 1200, 'height': 800}, device_scale_factor=2)
        page = await ctx.new_page()
        await page.goto('http://localhost:8123/lessons/04-eda-visualization.html', wait_until='networkidle', timeout=20000)
        links = await page.evaluate('''() => {
            const toc = document.getElementById('lesson-toc');
            const as = toc ? Array.from(toc.querySelectorAll('a')) : [];
            return as.map(a => ({href: a.getAttribute('href'), text: a.textContent.substring(0, 60)}));
        }''')
        print('TOC links:')
        for l in links:
            print('  ' + l['href'] + ': ' + l['text'])
        await browser.close()

asyncio.run(main())
