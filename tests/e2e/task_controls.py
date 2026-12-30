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
      },{
        id:'kitchen',title:'Kitchen',day:'2027-01-04',
        steps:[['Wash dishes',10],['Clean sink',5],['Sweep',10]],
        done:[false,false,false],scheduled:{2:'2027-01-05'}
      }]
    }))""")
    page.reload()
    dialog = page.get_by_role("dialog")
    nav = page.get_by_role("navigation")
    groups = page.locator(".task-title")
    book = page.get_by_role("region", name="Book", exact=True)
    kitchen = page.get_by_role("region", name="Kitchen", exact=True)
    expect(groups).to_have_text(["Book", "Kitchen"])
    expect(book.get_by_role("checkbox")).to_have_count(2)
    expect(kitchen.get_by_role("checkbox")).to_have_count(2)
    expect(kitchen.get_by_role("checkbox", name="Sweep")).to_have_count(0)
    click(kitchen, "View plan for Kitchen")
    expect(dialog.get_by_role("checkbox")).to_have_count(3)
    click(dialog, "Close")
    click(page, "Edit Write")
    dialog.get_by_label("Start time").fill("13:05")
    expect(dialog.get_by_label("In progress")).to_have_count(0)
    click(dialog, "Save step")
    page.reload()
    expect(groups).to_have_text(["Book", "Kitchen"])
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
    expect(groups).to_have_text(["Book", "Kitchen"])
    expect(book.locator(".task-count")).to_have_text("1 / 2")
    expect(kitchen.locator(".task-count")).to_have_text("0 / 2")
    expect(book.get_by_role("checkbox").last).to_have_accessible_name("Write")
    expect(book.get_by_role("checkbox").last).to_be_checked()
    page.get_by_role("checkbox", name="Write").uncheck()
    expect(groups).to_have_text(["Book", "Kitchen"])
    click(page, "Edit Write")
    expect(dialog.get_by_label("Start time")).to_have_value("")
    click(dialog, "Delete task")
    click(dialog, "Cancel")
    expect(dialog.get_by_label("Action")).to_have_value("Write")
    click(dialog, "Delete task")
    click(dialog, "Delete task")
    page.reload()
    expect(book.locator(".task-line")).to_have_count(1)
    page.get_by_role("checkbox", name="Read").check()
    popup = page.locator(".achievement")
    expect(popup.locator("strong")).to_have_text(["First step", "Finish line"])
    if width == 320:
        expect(popup).to_have_css("animation-name", "none")
    expect(popup).to_have_count(0)
    page.reload()
    expect(book.locator(".task-count")).to_have_text("1 / 1")
    expect(popup).to_have_count(0)
    click(page, "Edit Read")
    click(dialog, "Delete task")
    expect(dialog).to_contain_text("last task")
    click(dialog, "Delete task")
    expect(groups).to_have_text(["Kitchen"])
    expect(kitchen.get_by_role("checkbox")).to_have_count(2)
    page.context.close()
    print(f"PASS task controls and achievements at {width}px")


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which("chromium"))
    for width in [320, 1366]:
        check(browser, width)
    browser.close()
