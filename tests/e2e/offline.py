"""Check the production cache against the built planner running locally."""
import os
import shutil
from playwright.sync_api import expect, sync_playwright

url = os.getenv("PLANNER_TEST_URL", "http://localhost:3000")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
    context = browser.new_context(viewport={"width": 390, "height": 844})
    page = context.new_page()
    page.goto(url)
    page.get_by_role("button", name="Enable AI planning").click()
    page.get_by_role("button", name="Skip setup").click()
    page.wait_for_function("!!navigator.serviceWorker.controller")
    paths = page.evaluate("""async () => {
      const key = (await caches.keys()).find(k => k.startsWith('yougently-shell-'))
      return (await (await caches.open(key)).keys()).map(r => new URL(r.url).pathname)
    }""")
    assert "/index.html" in paths and not any(p.startswith("/api/") for p in paths)
    context.set_offline(True)
    page.close()
    page = context.new_page()
    page.goto(url, timeout=5000)
    page.get_by_role("button", name="Job applications").click()
    expect(page.get_by_role("heading", name="Plan your goal")).to_be_visible()
    assert page.evaluate("fetch('/api/config').then(() => false, () => true)")
    with page.expect_response("**/api/config") as check:
        context.set_offline(False)
    assert check.value.ok and not check.value.from_service_worker
    browser.close()
    print("PASS offline return, local planning, network-only API and reconnect")
