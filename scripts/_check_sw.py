import asyncio
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        ctx = await browser.new_context(viewport={'width': 1200, 'height': 800}, device_scale_factor=2)
        page = await ctx.new_page()
        await page.goto('http://localhost:8123/lessons/04-eda-visualization.html?v=3', wait_until='networkidle', timeout=20000)
        
        # Check if service worker is active
        sw_status = await page.evaluate('''() => {
            if ('serviceWorker' in navigator) {
                return navigator.serviceWorker.getRegistrations().then(regs => 
                    regs.map(r => ({active: !!r.active, scope: r.scope}))
                ).then(r => JSON.stringify(r));
            }
            return 'no service worker';
        }''')
        print('Service Worker:', sw_status)
        
        # Check the actual JS that's running
        js_content = await page.evaluate('''() => {
            const script = Array.from(document.querySelectorAll('script[src]')).find(s => s.src.includes('app.js'));
            return script ? script.src : 'none';
        }''')
        print('app.js URL:', js_content)
        
        # Check if the new code is in the running JS
        has_new_code = await page.evaluate('''() => {
            return fetch('/assets/app.js?v=3').then(r => r.text()).then(t => t.includes('tocContainer.children.length'));
        }''')
        print('Has new TOC code:', has_new_code)
        await browser.close()

asyncio.run(main())
