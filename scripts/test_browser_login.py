from playwright.sync_api import sync_playwright

def test():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        page.on('console', lambda msg: print(f'CONSOLE: {msg.type}: {msg.text}'))
        page.on('requestfailed', lambda req: print(f'REQ FAILED: {req.url}: {req.failure}'))
        page.on('response', lambda res: print(f'RESP: {res.status} {res.url}'))
        
        page.goto('http://localhost:3000/login')
        page.fill('input[type="text"]', 'admin_demo')
        page.fill('input[type="password"]', 'DemoSecurePass2026!')
        page.click('button[type="submit"]')
        page.wait_for_timeout(4000)
        print('Current URL:', page.url)
        print('Page Content Snippet:\n', page.locator('body').inner_text()[:400])
        browser.close()

if __name__ == '__main__':
    test()
