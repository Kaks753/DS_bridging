import asyncio, json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        # Desktop view to see TOC
        ctx = await browser.new_context(viewport={'width': 1200, 'height': 800}, device_scale_factor=2)
        page = await ctx.new_page()
        await page.goto('http://localhost:8123/lessons/04-eda-visualization.html', wait_until='networkidle', timeout=20000)
        
        # Check TOC content
        toc_html = await page.evaluate('''() => {
            const toc = document.getElementById('lesson-toc');
            return toc ? toc.innerHTML : 'NOT FOUND';
        }''')
        print('=== TOC HTML (first 1000 chars) ===')
        print(toc_html[:1000])
        
        # Check lesson headings
        headings = await page.evaluate('''() => {
            const hs = document.querySelectorAll('.lesson-body h2, .lesson-body h3');
            return Array.from(hs).map(h => ({tag: h.tagName, id: h.id, text: h.textContent.substring(0, 80)}));
        }''')
        print('\n=== HEADINGS ===')
        for h in headings:
            print(f"  {h['tag']}: {h['text']}")
        
        await browser.close()

asyncio.run(main())
