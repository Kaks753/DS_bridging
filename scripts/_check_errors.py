import asyncio
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        ctx = await browser.new_context(viewport={'width': 1200, 'height': 800}, device_scale_factor=2)
        page = await ctx.new_page()
        errors = []
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append(str(e)))
        await page.goto('http://localhost:8123/lessons/04-eda-visualization.html?v=3', wait_until='networkidle', timeout=20000)
        
        # Check TOC
        toc_links = await page.evaluate('''() => {
            const toc = document.getElementById('lesson-toc');
            return toc ? toc.querySelectorAll('a').length : 0;
        }''')
        print('TOC links:', toc_links)
        print('Console errors:', errors[:5])
        
        # Check if the new TOC code is running
        toc_code = await page.evaluate('''() => {
            return document.getElementById('lesson-toc') ? 'has toc' : 'no toc';
        }''')
        print('TOC container:', toc_code)
        await browser.close()

asyncio.run(main())
