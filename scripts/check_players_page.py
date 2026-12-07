from playwright.sync_api import sync_playwright

def check():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        page.on('console', lambda msg: print(f'CONSOLE: {msg.type}: {msg.text}'))
        
        # Login
        page.goto('http://localhost:3000/login')
        page.fill('input[type="text"]', 'admin_demo')
        page.fill('input[type="password"]', 'DemoSecurePass2026!')
        page.click('button[type="submit"]')
        page.wait_for_timeout(2000)
        
        # Go to /players
        page.goto('http://localhost:3000/players')
        page.wait_for_timeout(2000)
        print('Page title/h1:', page.locator('h1').all_text_contents())
        print('Body snippet:', page.locator('body').inner_text()[:600])
        browser.close()

if __name__ == '__main__':
    check()
