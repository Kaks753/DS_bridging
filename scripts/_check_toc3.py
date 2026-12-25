import asyncio
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        ctx = await browser.new_context(viewport={'width': 1200, 'height': 800}, device_scale_factor=2, ignore_https_errors=True)
        # Disable cache
        ctx = await browser.new_context(viewport={'width': 1200, 'height': 800}, device_scale_factor=2)
        # Use a new browser with no cache
        page = await ctx.new_page()
        await page.goto('http://localhost:8123/lessons/04-eda-visualization.html?v=3', wait_until='networkidle', timeout=20000)
        # Check the TOC
        toc_html = await page.evaluate('''() => {
            const toc = document.getElementById('lesson-toc');
            return toc ? toc.innerHTML : 'NOT FOUND';
        }''')
        print('TOC HTML (first 800 chars):')
        print(toc_html[:800])
        await browser.close()

asyncio.run(main())
