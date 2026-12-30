"""Run against a production build at PLANNER_TEST_URL."""
import os
import shutil
from datetime import datetime, timezone
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page(service_workers='block')
    page.clock.set_fixed_time(datetime(2027, 2, 12, 17, tzinfo=timezone.utc))
    page.goto(os.getenv('PLANNER_TEST_URL', 'http://localhost:3000'))
    page.get_by_role("button", name="Continue without AI").click()
    page.get_by_role('button', name='Skip setup', exact=True).click()
    # A wholly past date is a history note. Use an ongoing range for a plan.
    page.get_by_role('button', name='Plan ahead', exact=True).click()
    picker = page.get_by_role('dialog')
    for name in ['Date range', 'February 11, 2027', 'February 15, 2027', 'Use dates']:
        picker.get_by_role('button', name=name, exact=True).click()
    page.get_by_role('button', name='Job applications', exact=True).click()
    expect(page.locator('.prep').get_by_text('New tasks begin', exact=False)).to_be_visible()
    page.get_by_role('button', name='Save plan', exact=True).click()
    data = page.evaluate("JSON.parse(localStorage.getItem('goodenough-v1'))")
    goal = data['goals'][0]
    assert goal['day'] == '2027-02-12', goal
    assert goal['startedOn'] == '2027-02-11', goal
    page.get_by_role('button', name='Previous day', exact=True).click()
    expect(page.locator('.day-list input[type=checkbox]')).to_have_count(0)
    browser.close()
    print('PASS historical start retained and no newly scheduled tasks yesterday')
