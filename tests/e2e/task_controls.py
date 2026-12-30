"""Exercise the production planner with isolated local storage and no AI calls."""
import os
import shutil
from datetime import datetime, timezone
from playwright.sync_api import expect, sync_playwright


def click(scope, label):
    scope.get_by_role("button", name=label, exact=True).click()


def check(browser, width):
    page = browser.new_page(
        viewport={"width": width, "height": 844},
        service_workers="block",
        timezone_id="UTC",
        reduced_motion="reduce" if width == 320 else "no-preference",
    )
    page.set_default_timeout(5000)
    page.clock.set_fixed_time(datetime(2027, 1, 4, 8, tzinfo=timezone.utc))
    page.goto(os.getenv("PLANNER_TEST_URL", "http://localhost:3000"))
    page.evaluate("""() => localStorage.setItem('goodenough-v1', JSON.stringify({
      ai:false, last:'2027-01-04',profile:{areas:[]},
      stats:{small:0,regular:0,restarts:0},events:[],goals:[{
        id:'book',title:'Book',day:'2027-01-04',
        steps:[['Read',15],['Write',20]],done:[false,false]
      }]
    }))""")
    page.reload()
    dialog = page.get_by_role("dialog")
    nav = page.get_by_role("navigation")
    groups = page.locator(".task-group")
    expect(groups).to_have_text(["To do"])
    click(page, "Edit Write")
    dialog.get_by_label("Start time").fill("13:05")
    dialog.get_by_label("In progress").check()
    click(dialog, "Save step")
    page.reload()
    expect(groups).to_have_text(["In progress", "To do"])
    expect(page.locator(".task-line").first).to_contain_text("1:05 PM–1:25 PM")
    click(nav, "Calendar")
    expect(page.locator(".agenda .event")).to_contain_text("1:05 PM")
    click(nav, "Week")
    expect(page.locator(".wk-step").first).to_contain_text("1:05 PM–1:25 PM")
    page.locator(".wk-open").first.click()
    click(dialog, "Edit Write")
    click(dialog, "Clear time")
    click(dialog, "Save step")
    expect(dialog).not_to_contain_text("1:05 PM")
    dialog.get_by_role("checkbox", name="Write").check()
    expect(dialog.locator(".achievement")).to_contain_text("First step")
    click(dialog, "Close")
    click(nav, "Today")
    expect(groups).to_have_text(["To do", "Completed"])
    page.get_by_role("checkbox", name="Write").uncheck()
    expect(groups).to_have_text(["In progress", "To do"])
    click(page, "Edit Write")
    expect(dialog.get_by_label("Start time")).to_have_value("")
    click(dialog, "Delete task")
    click(dialog, "Cancel")
    expect(dialog.get_by_label("In progress")).to_be_checked()
    click(dialog, "Delete task")
    click(dialog, "Delete task")
    page.reload()
    expect(page.locator(".task-line")).to_have_count(1)
    page.get_by_role("checkbox", name="Read").check()
    popup = page.locator(".achievement")
    expect(popup.locator("strong")).to_have_text(["First step", "Finish line"])
    if width == 320:
        expect(popup).to_have_css("animation-name", "none")
    expect(popup).to_have_count(0)
    page.reload()
    expect(groups).to_have_text(["Completed"])
    expect(popup).to_have_count(0)
    click(page, "Edit Read")
    click(dialog, "Delete task")
    expect(dialog).to_contain_text("last task")
    click(dialog, "Delete task")
    expect(page.locator(".today-free")).to_be_visible()
    page.context.close()
    print(f"PASS task controls and achievements at {width}px")


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which("chromium"))
    for width in [320, 1366]:
        check(browser, width)
    browser.close()
