"""Run python tests/e2e/qa.py with the planner listening on localhost:3000.

Requires playwright and chromium. Uses disposable profiles and blocks external
traffic. No model request is ever sent, even when a server key is configured.
"""
import re
import shutil
from datetime import datetime, timezone
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

URL = "http://localhost:3000"


def capture(page, text):
    field = page.get_by_placeholder(re.compile("on your mind", re.I))
    field.fill(text)
    field.press("Enter")


def storage(page):
    return page.evaluate("JSON.parse(localStorage.getItem('goodenough-v1'))")


def modal(page):
    dialog = page.get_by_role("dialog")
    expect(dialog).to_be_visible()
    layout(page)
    return dialog


def button(scope, label):
    return scope.get_by_role("button", name=label, exact=True)


def tab(page, label):
    button(page.get_by_role("navigation"), label).click()


def daily(page, text):
    return page.locator(".day-list").get_by_role("checkbox", name=text, exact=True)


def xp(page, value):
    expect(page.locator(".pg-rank strong")).to_have_text(f"{value} XP")
    expect(page.locator(".pg-rank h2")).to_have_text(f"Level {1 + value // 100}")
    expect(page.get_by_role("progressbar", name="Level progress")).to_have_attribute(
        "aria-valuenow", str(value % 100)
    )


def layout(page):
    page.evaluate("document.fonts.ready")
    width, content = page.evaluate("[innerWidth, document.documentElement.scrollWidth]")
    assert content <= width, f"Horizontal scroll: {content}px on {width}px viewport"
    for role in ["button", "checkbox", "textbox", "combobox", "dialog", "progressbar"]:
        unnamed = page.get_by_role(role, name="", exact=True)
        assert not unnamed.count(), f"Missing accessible name: {unnamed.first.evaluate('e=>e.outerHTML')}"


def check(browser, width, height):
    page = browser.new_page(
        viewport={"width": width, "height": height},
        has_touch=width < 600,
        locale="en-US",
        timezone_id="America/New_York",
        service_workers="block",
    )
    page.set_default_timeout(4000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    def guard(route):
        url = urlparse(route.request.url)
        if (url.netloc != "localhost:3000" or url.path == "/api/plan"
                or route.request.method != "GET"):
            errors.append(f"Unexpected request to {url.netloc}{url.path}")
            route.abort()
        else:
            route.continue_()

    page.route("**/*", guard)
    try:
        # Deterministic dates in a zone west of UTC, including a month boundary.
        page.clock.set_fixed_time(datetime(2027, 1, 31, 17, tzinfo=timezone.utc))
        page.goto(URL)
        onboard(page)
        if width == 390:
            help_without_goals(page)
        quick_starts(page)
        workflows(page)
        scheduling(page)
        weekly(page)
        if width == 1366:
            mock_reminders(page)
            mock_model(page)
            daily_sessions(page)
        if width == 390:
            daily_sessions(page)
            upgrade(page)
            historical_dates(page)
        assert not errors, errors
    except Exception:
        print(page.locator("body").aria_snapshot())
        if errors:
            print(errors)
        raise
    finally:
        page.context.close()
    print(f"PASS {width}x{height}")


def onboard(page):
    button(page, "Continue without AI").click()
    assert storage(page)["ai"] is False
    button(page, "Career").click()
    for label in ["Health", "A full step", "Getting started"]:
        button(page, label).click()
        expect(button(page, label)).to_have_attribute("aria-pressed", "true")
        layout(page)
        button(page, "Open planner" if label == "Getting started" else "Continue").click()
    expect(page.get_by_placeholder(re.compile("on your mind", re.I))).to_be_visible()
    data = storage(page)
    assert not data["events"] and not data["goals"]
    page.reload()
    expect(page.get_by_placeholder(re.compile("on your mind", re.I))).to_be_visible()
    layout(page)


def practice(page):
    guide = page.locator(".help-guide")
    choices = guide.locator(".guide-options button")
    layout(page)
    choices.first.click()
    layout(page)
    button(guide, "Continue").click()
    choices.first.click()
    layout(page)
    guide.locator("details summary").first.click()
    expect(guide.locator("details a").first).to_have_attribute("href", re.compile("^https://"))
    return guide


def finish_guide(page):
    guide = practice(page)
    button(guide, "Walk me through it").click()
    for action in ["Continue", "Continue", "Check in"]:
        expect(guide.locator("textarea")).to_be_visible()
        button(guide, action).click()
    button(guide, "I’m still struggling").click()
    expect(guide).to_contain_text("Try a different approach")
    layout(page)
    button(guide, "Finish here").click()
    expect(page.locator(".capture")).to_be_visible()


def help_without_goals(page):
    before = storage(page)
    links = page.locator(".help-link")
    expect(links).to_have_count(3)
    button(page, "See all").click()
    expect(links).to_have_count(8)
    labels = links.all_inner_texts()
    assert len(set(labels)) == 8
    for label in labels:
        if links.count() == 3:
            button(page, "See all").click()
        links.filter(has_text=label).click()
        finish_guide(page)
    capture(page, "I keep overthinking")
    guide = practice(page)
    button(guide, "Walk me through it").click()
    note = guide.locator("textarea")
    note.fill("private reflection")
    for action in ["Continue", "Continue", "Check in", "Yes, a little", "Pin to Today"]:
        button(guide, action).click()
    page.reload()
    expect(links.first).to_have_text("I’m overthinking")
    assert "private reflection" not in str(storage(page))
    page.locator(".pinned-help button").first.click()
    guide = practice(page)
    button(guide, "Walk me through it").click()
    expect(guide.locator("textarea")).to_have_value("")
    button(guide, "Close").click()
    button(page, "Unpin guide").click()
    expect(page.locator(".pinned-help")).to_have_count(0)
    for key in ["goals", "events", "stats"]:
        assert storage(page)[key] == before[key]


def quick_starts(page):
    """Every preset goes straight to setup. The shortcuts survive saving."""
    shortcuts = page.locator(".quick-grid button")
    picks = ["Job applications", "Weekly workouts"]
    expect(shortcuts).to_have_text(picks)
    button(page, "Show all").click()
    expect(shortcuts).to_have_count(6)
    button(page, "My picks").click()
    expect(shortcuts).to_have_text(picks)
    button(page, "Show all").click()
    expect(shortcuts.first).to_contain_text("Job applications")
    labels = shortcuts.all_inner_texts()
    for i, label in enumerate(labels):
        shortcuts.nth(i).click()
        if "Weekly workouts" in label:
            expect(button(page, "Add Strength")).to_be_visible()
            button(page, "Cancel").click()
        else:
            expect(page.get_by_role("heading", name="Plan your goal")).to_be_visible()
            expect(page.get_by_label("Step 1", exact=True)).to_be_visible()
            layout(page)
            button(page, "Back").click()
        expect(page.locator(".capture input")).to_have_value("")
        assert not storage(page)["goals"]

    shortcuts.first.click()
    page.get_by_label("Step 1", exact=True).fill("Choose one opening")
    button(page, "Save plan").click()
    expect(shortcuts).to_have_text(labels)
    button(page, "My picks").click()
    expect(shortcuts).to_have_text(picks)
    expect(daily(page, "Choose one opening")).to_be_visible()
    expect(page.locator(".day-list").get_by_role("checkbox")).to_have_count(1)
    shortcuts.first.click()
    expect(button(page, "Save plan")).to_be_visible()
    button(page, "Back").click()
    daily(page, "Choose one opening").click()
    tab(page, "Progress")
    layout(page)
    xp(page, 10)
    expect(page.locator('.pg-badge[data-earned="true"]')).to_have_count(1)
    expect(page.locator(".pg-goal")).to_contain_text("1 of 4 steps")
    tab(page, "Week")
    layout(page)
    expect(page.locator(".wk-day")).to_have_count(7)
    expect(page.locator(".wk-check")).to_have_count(1)
    expect(page.locator(".wk-check")).to_be_checked()
    button(page, "Next week").click()
    expect(page.locator(".wk-check")).to_have_count(3)
    for item in page.locator(".wk-check").all():
        item.click()
    button(page, "View Monday, February 1").click()
    expect(page.get_by_role("heading", level=1)).to_contain_text("February 1")
    expect(page.locator(".day-list").get_by_role("checkbox")).to_be_checked()
    tab(page, "Progress")
    xp(page, 65)
    expect(page.locator('.pg-badge[data-earned="true"]')).to_have_count(2)
    expect(page.locator(".pg-goal")).to_contain_text("100%")
    page.locator(".pg-goal").click()
    dialog = modal(page)
    last = dialog.get_by_role("checkbox").last
    last.click()
    button(dialog, "Close").click()
    xp(page, 30)
    page.locator(".pg-goal").click()
    last.click()
    button(dialog, "Close").click()
    xp(page, 65)
    page.locator(".pg-goal").click()
    for item in dialog.get_by_role("checkbox").all():
        item.click()
    button(dialog, "Remove goal").click()
    button(dialog, "Remove goal").click()
    xp(page, 0)
    expect(page.locator(".pg-goal")).to_have_count(0)


def workflows(page):
    button(page.get_by_role("navigation"), "Calendar").click()
    layout(page)
    button(page, "Next month").click()
    expect(button(page, "February 14, 2027")).to_be_visible()
    button(page, "Previous month").click()
    expect(button(page, "January 31, 2027")).to_have_attribute("aria-pressed", "true")
    button(page.get_by_role("navigation"), "Today").click()
    original = storage(page)["events"]
    capture(page, "Dentist tomorrow 3pm")
    form = modal(page)
    expect(form.locator('[type=date]')).to_have_value("2027-02-01")
    expect(form.locator('[type=time]')).to_have_value("15:00")
    assert storage(page)["events"] == original
    button(form, "Close").click()
    assert storage(page)["events"] == original
    capture(page, "Coffee today 4pm")
    button(modal(page), "Save event").click()
    expect(page.get_by_text("Coffee", exact=True)).to_be_visible()
    events = storage(page)["events"]
    assert len(events) == len(original) + 1

    capture(page, "I want to learn French")
    if page.locator("dialog[open]").count():
        button(page,"Keep it local").click()
    first_step = "Learn three greetings and use them in a short dialogue"
    expect(daily(page, first_step)).to_be_visible()
    page.reload()
    expect(daily(page, first_step)).to_be_visible()
    assert len(storage(page)["goals"][0]["steps"]) > 1
    layout(page)
    # A checkbox should work with keyboard and pointer input in any order.
    first = page.get_by_role("checkbox", name=re.compile(first_step))
    first.press("Space")
    expect(first).to_be_checked()
    expect(page.get_by_role("progressbar").first).to_have_attribute("aria-valuenow", "1")
    assert storage(page)["goals"][0]["done"][0]
    first.click()
    expect(first).not_to_be_checked()
    expect(page.get_by_role("progressbar").first).to_have_attribute("aria-valuenow", "0")
    assert not storage(page)["goals"][0]["done"][0]
    first.click()
    page.reload()
    expect(first).to_be_checked()

    # Preserve progress and appointments through a two-week gap.
    page.clock.set_fixed_time(datetime(2027, 2, 14, 17, tzinfo=timezone.utc))
    page.reload()
    button(page, "Restart").click()
    intervention(page, "Find a new anchor")
    assert storage(page)["stats"]["restarts"] == 1
    assert storage(page)["goals"][0]["done"][0]
    button(page, "I’m stuck").click()
    intervention(page, "Choose a smaller finish line")
    assert storage(page)["events"] == events

    # Break support should leave unrelated plans alone.
    before = storage(page)["goals"]
    capture(page, "I can't stop scrolling through private photos")
    finish_guide(page)
    assert "private photos" not in str(storage(page))
    assert storage(page)["goals"] == before

    # Make sure resetting behavioral memory preserves personal progress.
    button(page, "Me").click()
    size = page.get_by_role("combobox", name="Step size for new goals")
    help_text = page.locator("#step-size-help")
    for value, description in [
        ("small", "a shorter first step"),
        ("", "Adaptive mode compares"),
        ("full", "the full first step"),
    ]:
        size.select_option(value=value)
        expect(help_text).to_contain_text(description)
        expect(size).to_have_value(value)
    page.reload()
    tab(page, "Me")
    expect(size).to_have_value("full")
    expect(help_text).to_contain_text("the full first step")
    button(page, "Reset behavioral memory").click()
    button(modal(page), "Reset memory").click()
    expect(page.get_by_text("No step history yet.")).to_be_visible()
    page.reload()
    tab(page, "Progress")
    xp(page, 10)
    expect(page.get_by_role("button", name=re.compile("Learn French"))).to_be_visible()
    own = storage(page)
    assert len(own["goals"]) == 1 and own["goals"][0]["done"][0]
    assert len(own["events"]) == 1 and own["events"][0]["title"] == "Coffee"
    assert not any(own["stats"].values())
    layout(page)


def intervention(page, prompt):
    button(practice(page), "Adjust a task").click()
    expect(page.get_by_role("combobox", name="Step", exact=True)).to_have_value("1")
    for text in [prompt, "Right after a meal", "Apply to my plan"]:
        layout(page)
        button(page, text).click()
    expect(page.get_by_placeholder(re.compile("on your mind", re.I))).to_be_visible()


def scheduling(page):
    button(page.get_by_role("navigation"), "Today").click()
    capture(page, "i want to go back to applying jobs at germany regularly")
    page.wait_for_function(
        "() => JSON.parse(localStorage.getItem('goodenough-v1')).goals.length === 2"
    )
    job = storage(page)["goals"][0]
    assert job["title"] == "Apply for jobs in Germany regularly", job
    assert "weekly" in job["steps"][-1][0].lower()
    expect(daily(page, "Save one job opening in Germany")).to_be_visible()
    expect(page.get_by_text("Sketch your coffee cup")).to_have_count(0)
    layout(page)

    button(page, "Jump to date").click()
    picker = modal(page)
    picker.get_by_label("Year", exact=True).select_option("2028")
    picker.get_by_label("Month", exact=True).select_option("02")
    button(picker, "February 29, 2028").click()
    button(picker, "Go to date").click()
    expect(page.get_by_role("heading", level=1)).to_contain_text("February 29")
    assert storage(page)["goals"][0] == job

    for kind, dates, text, start, end in [
        ("Date", ["March 1, 2028"], "Plan a trip", "2028-03-01", "2028-03-01"),
        ("Month", ["April"], "Learn to draw", "2028-04-01", "2028-04-30"),
        ("Date range", ["May 27, 2028", "June 12, 2028"],
         "Organize a wedding", "2028-05-27", "2028-06-12"),
    ]:
        button(page, "Plan ahead").click()
        picker = modal(page)
        button(picker, kind).click()
        picker.get_by_label("Year", exact=True).select_option("2028")
        if kind != "Month":
            picker.get_by_label("Month", exact=True).select_option(start[5:7])
        for i, name in enumerate(dates):
            if i:
                expect(button(picker, "Use dates")).to_be_disabled()
                button(picker, "Next month").click()
            button(picker, name).click()
        button(picker, "Use dates").click()
        capture(page, text)
        expect(page.get_by_placeholder(re.compile("on your mind", re.I))).to_have_value("")
        saved = storage(page)["goals"][0]
        assert saved["day"] == start, saved
        assert saved["window"]["end"] == end, saved
        assert saved["window"]["day"] == start, saved
        assert saved["window"]["kind"] == {
            "Date": "day", "Month": "month", "Date range": "range",
        }[kind], saved
        layout(page)


def weekly(page):
    """Build a customized week without granting notification permission."""
    button(page.get_by_role("navigation"), "Today").click()
    original = storage(page)
    capture(page, "I want to get back to working out")
    button(page, "Add Strength").click()
    layout(page)
    button(page, "Continue").click()
    for choice in ["Monday", "Wednesday", "Morning", "Midday"]:
        button(page, choice).click()
        expect(button(page, choice)).to_have_attribute("aria-pressed", "true")
    layout(page)
    button(page, "Continue").click()
    sessions = page.get_by_role("combobox", name=re.compile("Day for"))
    expect(sessions).to_have_count(4)
    layout(page)
    selected = [s.input_value() for s in sessions.all()]
    assert len(set(selected)) == 4 and set(selected).isdisjoint({"0", "2"})
    sessions.first.select_option(selected[1])
    assert len(set(s.input_value() for s in sessions.all())) == 4
    # Nothing should be committed before the review screen is accepted.
    assert storage(page)["goals"] == original["goals"]
    button(page, "Save weekly plan").click()
    expect(page.locator(".quick-grid button")).to_have_count(2)
    expect(button(page, "Weekly workouts")).to_be_visible()
    layout(page)
    after = storage(page)
    assert len(after["goals"]) == len(original["goals"]) + 1
    goal = after["goals"][0]
    week = goal["week"]
    assert week["counts"] == [2, 1, 1]
    assert week["office"] == [0, 2]
    assert week["time"] == "12:00" and week["start"] == "2027-02-14"
    assert after["events"] == original["events"]
    assert 6 in week["days"]
    today = goal["steps"][week["days"].index(6)][0]
    detail = button(page, "View plan for My weekly workouts")
    expect(detail).to_have_count(1)
    expect(daily(page, today)).to_be_visible()
    button(page, "Next day").click()
    expect(detail).to_have_count(0)
    button(page, "Previous day").click()
    button(page, "View week").click()
    sunday = page.locator('.wk-day[data-date="2027-02-14"]')
    session = sunday.get_by_role("checkbox", name=today, exact=True)
    session.press("Space")
    expect(session).to_be_checked()
    completed = storage(page)["goals"][0]["history"]
    assert completed == {"2027-02-14": True}
    button(page, "Next week").click()
    # Both plans share the week. Each has its own four scheduled actions.
    expect(page.locator(".wk-check")).to_have_count(8)
    expect(page.locator(".wk-step").filter(has_text="Apply for jobs in Germany regularly")).to_have_count(4)
    expect(page.locator(".wk-step").filter(has_text=goal["title"])).to_have_count(4)
    for index in range(7):
        by_day = page.locator(f'.wk-day[data-date="2027-02-{15 + index}"] .wk-step').filter(has_text=goal["title"]).get_by_role("checkbox")
        expect(by_day).to_have_count(int(index in week["days"]))
        if index in week["days"]:
            expect(by_day).not_to_be_checked()
    button(page, "This week").click()
    expect(session).to_be_checked()
    tab(page, "Progress")
    xp(page, 20)
    expect(page.locator(".pg-goal").first).to_contain_text("1 of 4 sessions")
    page.reload()
    expect(daily(page, today)).to_be_checked()
    assert storage(page)["goals"][0]["history"] == completed
    detail.click()
    dialog = modal(page)
    expect(dialog.get_by_text("Workout reminders")).to_be_visible()
    checklist = dialog.get_by_role("checkbox")
    expect(checklist).to_have_count(4)
    expect(checklist.first).to_be_checked()
    button(dialog, "Close").click()


def mock_reminders(page):
    """Exercise opt-in and deletion only with local test doubles."""
    requests = []

    def fake_server(route):
        req = route.request
        requests.append((req.method, req.post_data_json))
        route.fulfill(json={"ok": True, "key": "test-dummy"})

    page.route("**/api/push", fake_server)
    page.add_init_script("""(() => {
        const fake = {endpoint: 'https://example.invalid/push',
                      unsubscribe: async () => true};
        const registration = {pushManager: {getSubscription: async () => fake}};
        Object.defineProperty(navigator, 'serviceWorker', {value: {
            addEventListener: () => {},
            removeEventListener: () => {},
            register: async () => registration,
            ready: Promise.resolve(registration),
            getRegistration: async () => registration
        }});
        Object.defineProperty(window, 'Notification', {value: {
            permission: 'granted', testDouble: true,
            requestPermission: async () => 'granted'
        }});
    })()""")
    page.reload()
    assert page.evaluate("Notification.testDouble === true")
    button(page, "View plan for My weekly workouts").click()
    button(page, "Enable").click()
    expect(button(page, "Turn off")).to_be_visible()
    assert [method for method, _ in requests] == ["GET", "PUT"]
    body = requests[1][1]
    assert set(body) == {"zone", "subscription", "plans"}
    assert body["zone"] == "America/New_York"
    assert body["plans"][0]["time"] == "12:00"
    assert body["plans"][0]["skip"] == list(storage(page)["goals"][0]["history"])
    assert set(body["plans"][0]) <= {"start", "end", "time", "days", "skip"}
    button(page, "Turn off").click()
    expect(button(page, "Enable")).to_be_visible()
    assert requests[-1][0] == "DELETE"
    assert not page.evaluate("localStorage.getItem('planner-push-token')")


def mock_model(page):
    """Verify consent, minimal request shape, usage and fallback without a key."""
    calls = []

    def plan(route):
        calls.append(route.request.post_data_json)
        if len(calls) > 1:
            route.fulfill(status=502, json={"error": "unavailable"})
            return
        route.fulfill(json={
            "title": "Mural",
            "steps": [["Draw a mural outline", 10, "Find a pencil"]],
            "tokens": 234,
        })

    page.route("**/api/config", lambda r: r.fulfill(json={"available": True}))
    page.route("**/api/plan", plan)
    page.reload()
    capture(page, "I want to read more")
    expect(page.get_by_text("Choose a book and put it within reach")).to_be_visible()
    assert not calls
    button(page, "Settings").click()
    modal(page).get_by_role("checkbox", name="Enable AI").check()
    button(page.get_by_role("dialog"), "Close").click()
    capture(page, "I want to paint a mural")
    expect(page.get_by_text("Draw a mural outline")).to_be_visible()
    assert calls == [{"text": "I want to paint a mural", "small": False}]
    assert storage(page)["tokens"] == 234
    capture(page, "I want to clean my closet")
    expect(page.get_by_text("Pick one small surface")).to_be_visible()
    assert len(calls) == 2
    assert storage(page)["tokens"] == 234


def daily_sessions(page):
    """Use a disposable profile to test opt-in, quotas and saved goal revisions."""
    calls = []
    def mock(route):
        data = route.request.post_data_json
        calls.append(data)
        if len(calls)==1:
            route.fulfill(status=429, json={"error":"insufficient-quota"})
            return
        steps = [[f"Practice dialogue {i+1}",10,"Say hello"] for i in range(data["sessions"])]
        route.fulfill(json={"title":"Daily practice","steps":steps,"tokens":200})
    page.route("**/api/config",lambda route:route.fulfill(json={"available":True}))
    page.route("**/api/plan",mock)
    previous = storage(page)
    data = dict(previous)
    data.pop('ai',None)
    data.update({"tokens":0,"goals":[]})
    page.evaluate("data=>localStorage.setItem('goodenough-v1',JSON.stringify(data))",data)
    page.reload()
    expect(button(page,"Enable AI planning")).to_be_visible()
    assert not calls
    with page.expect_response("**/api/config"):
        button(page,"Enable AI planning").click()
    capture(page,"Start a new LEGO hobby")
    expect(page.get_by_text("OpenAI quota exhausted.",exact=False)).to_be_visible()
    assert calls == [{"text":"Start a new LEGO hobby","small":False}]
    expect(page.locator(".day-list")).to_contain_text("LEGO house")
    assert storage(page)["goals"][0]["ai"] is False
    layout(page)
    button(page,"Show all").click()
    button(page,"Learn a language").click()
    page.get_by_label("Language",exact=True).fill("French")
    page.get_by_role("combobox",name="Level",exact=True).select_option("Intermediate")
    button(page,"Generate with AI").click()
    expect(page.get_by_text("Review AI steps")).to_be_visible()
    assert len(calls)==2 and "French" in calls[-1]["text"] and "Intermediate" in calls[-1]["text"]
    assert calls[-1]["sessions"]==4
    assert len(storage(page)["goals"])==1
    button(page,"Save plan").click()
    expect(daily(page,"Practice dialogue 1")).to_be_visible()
    assert len(calls)==2
    daily(page,"Practice dialogue 1").click()
    original=storage(page)["goals"][0]
    button(page,"View plan for Learn French").click()
    button(modal(page),"Plan with AI").click()
    page.get_by_role("dialog").get_by_role('textbox').fill("French at a café")
    button(page,"Generate sessions").click()
    expect(button(page,"Use these sessions")).to_be_visible()
    assert calls[-1]=={"text":"Learn French\nFrench at a café","small":False,"sessions":3}
    assert storage(page)["goals"][0]==original
    layout(page)
    button(page,"Use these sessions").click()
    expect(button(modal(page),"Rename goal")).to_be_visible()
    updated=storage(page)["goals"][0]
    for key in ["id","day","done","window"]:
        assert original[key]==updated[key]
    assert updated["steps"][0]==original["steps"][0]
    assert storage(page)["tokens"]==400 and len(calls)==3
    button(page,"Close").click()
    # The reference is safe to display. Neither input nor provider text belongs in logs.
    def truncated(route):
        route.fulfill(status=502, headers={"X-Planner-Ref":"123abc456def"}, json={"error":"output-truncated","detail":"private fixture"})
    page.route("**/api/plan",truncated)
    button(page,"Job applications").click()
    button(page,"Generate with AI").click()
    expect(page.get_by_role("alert")).to_contain_text("length limit")
    expect(page.get_by_role("alert")).to_contain_text("123abc456def")
    button(page,"Settings").click()
    dialog=modal(page)
    button(dialog,"Application logs").click()
    entries=dialog.get_by_role("list", name="Recent events")
    expect(entries).to_contain_text("123abc456def")
    expect(entries).to_contain_text("output-truncated")
    expect(entries).to_contain_text("insufficient-quota")
    assert not re.search("French|dialogue|Apply for|private fixture|tokens|LEGO", entries.inner_text(), re.I)
    layout(page)
    button(dialog,"Clear logs").click()
    expect(dialog.get_by_text("No events in this tab.")).to_be_visible()
    button(dialog,"Close").click()
    page.unroute("**/api/plan",truncated)
    button(page,"Retry AI").click()
    expect(page.get_by_text("Review AI steps")).to_be_visible()
    assert len(calls)==4
    page.evaluate("data=>localStorage.setItem('goodenough-v1',JSON.stringify(data))",previous)
    page.reload()


def upgrade(page):
    old = storage(page)
    old.pop("profile")
    old["events"].append({"day":"2027-02-01", "time":"17:00", "id":"example-event","demo":True,"title":"Dinner with Emma"})
    old["goals"].append({"at":0,"day":"2027-02-01","demo":True,"id":"old-example","title":"Daily sketching","steps":[["Sketch your coffee cup",10]]})
    page.evaluate("old => localStorage.setItem('goodenough-v1',JSON.stringify(old))",old)
    page.reload()
    button(page, "Skip setup").click()
    expect(page.locator(".capture")).to_be_visible()
    expect(page.locator(".quick-grid button")).to_have_count(6)
    expect(button(page, "Show all")).to_have_count(0)
    assert storage(page)["events"]==old["events"][:-1]
    assert storage(page)["goals"]==old["goals"][:-1]
    button(page, "Me").click()
    page.get_by_role("button",name=re.compile("Edit profile")).click()
    for label in ["Learning","Continue","A small start","Continue","Switching off","Save profile"]:
        button(page,label).click()
    expect(page.locator(".help-link").first).to_contain_text("I’m on autopilot")
    expect(page.locator(".quick-grid button")).to_have_text(["Learn a language"])
    page.reload()
    expect(page.locator(".quick-grid button")).to_have_text(["Learn a language"])
    previous_count = len(storage(page)["goals"])
    capture(page, "Practice Spanish for two weeks")
    if page.locator("dialog[open]").count():
        button(page, "Keep it local").click()
    page.wait_for_function(
        "count => JSON.parse(localStorage.getItem('goodenough-v1')).goals.length === count + 1",
        arg=previous_count,
    )
    expect(page.get_by_role("checkbox").first).to_be_visible()
    assert storage(page)["preference"] == "small"
    period=storage(page)["goals"][0]["window"]
    assert period=={"kind":"range","day":"2027-02-14","end":"2027-02-27"},period
    page.reload()
    expect(page.get_by_role("checkbox").first).to_be_visible()


def historical_dates(page):
    """Backfill one record per period and plan only inside the remaining window."""
    page.clock.set_fixed_time(datetime(2027, 1, 31, 17, tzinfo=timezone.utc))
    page.evaluate("""() => {
        const {profile} = JSON.parse(localStorage.getItem('goodenough-v1'))
        localStorage.setItem('goodenough-v1', JSON.stringify({
            profile, ai: false, last: '2027-01-31',
            goals: [], events: [], stats: {small: 0, regular: 0, restarts: 0}
        }))
    }""")
    page.reload()

    def add(text, *dates):
        tab(page, "Today")
        button(page, "Plan ahead").click()
        picker = modal(page)
        button(picker, "Date range" if len(dates) == 2 else "Date").click()
        for date in dates:
            picker.get_by_label("Month", exact=True).select_option(date[5:7])
            button(picker, datetime.fromisoformat(date).strftime("%B %-d, %Y")).click()
        button(picker, "Use dates").click()
        field = page.locator(".capture input")
        field.fill(text)
        field.press("Enter")
        expect(field).to_have_value("")

    add("Finished a workout", "2027-01-13")
    notes = page.locator(".history-entry")
    expect(notes).to_contain_text("Finished a workout")
    single, = storage(page)["records"]
    assert single["day"] == single["end"] == "2027-01-13"
    add("Library project", "2027-01-19", "2027-01-21")
    expect(notes).to_contain_text("Library project")
    saved = storage(page)
    assert not saved["events"] and not saved["goals"]
    assert len(saved["records"]) == 2
    period = next(item for item in saved["records"] if item["text"] == "Library project")
    assert (period["day"], period["end"]) == ("2027-01-19", "2027-01-21")
    page.reload()
    expect(page.locator(".capture")).to_be_visible()
    expect(notes).to_have_count(0)
    tab(page, "Calendar")
    button(page, "January 13, 2027").click()
    expect(notes).to_contain_text("Finished a workout")
    button(page, "January 20, 2027").click()
    notes.filter(has_text="Library project").click()
    dialog = modal(page)
    dialog.locator("textarea").fill("Library project completed")
    button(dialog, "Save note").click()
    expect(notes).to_contain_text("Library project completed")
    tab(page, "Week")
    expect(notes).to_have_count(3)
    for i in (1, 2, 3):
        expect(page.locator(".wk-day").nth(i)).to_contain_text("Library project completed")
    layout(page)
    assert len(storage(page)["records"]) == 2

    for count, dates in enumerate([
        ("2027-01-25", "2027-01-31"),
        ("2027-01-27", "2027-02-03"),
        ("2027-01-31",),
        ("2027-02-06",),
        ("2027-02-08", "2027-02-12"),
    ], 1):
        add(f"Organize bookshelf {count}", *dates)
        goals = storage(page)["goals"]
        assert len(goals) == count, goals
        goal = goals[0]
        assert goal["day"] == goal["window"]["day"] == max("2027-01-31", dates[0])
        assert goal["window"]["end"] == dates[-1]
        if dates[0] < "2027-01-31":
            assert goal["startedOn"] == dates[0]

            record = storage(page)["records"][0]
            assert record["started"] and record["day"] == dates[0]
            assert record["end"] == "2027-01-30"
            expect(notes).to_have_count(0)

    # Active plans must not intercept a historical progress or appointment note.
    existing = storage(page)["goals"]
    add("Finished reading", "2027-01-04")
    expect(notes.locator("s")).to_have_text("Finished reading")
    capture(page, "Dentist tomorrow at 3pm")
    expect(notes).to_have_count(2)
    assert storage(page)["records"][0]["day"] == "2027-01-04"
    assert storage(page)["goals"] == existing and not storage(page)["events"]
    tab(page, "Calendar")
    button(page, "Add past note").click()
    dialog = modal(page)
    dialog.locator("textarea").fill("Another memory")
    button(dialog, "Save note").click()
    notes.filter(has_text="Another memory").click()
    button(modal(page), "Remove note").click()
    button(modal(page), "Remove note").click()
    expect(notes).to_have_count(2)

    tab(page, "Today")
    button(page, "Plan ahead").click()
    picker = modal(page)
    button(picker, "Month").click()
    picker.get_by_label("Year", exact=True).select_option("2026")
    button(picker, "December").click()
    button(picker, "Use dates").click()
    capture(page, "December reading")
    month = storage(page)["records"][0]
    assert (month["day"], month["end"]) == ("2026-12-01", "2026-12-31")
    assert storage(page)["goals"] == existing
    layout(page)


if __name__ == "__main__":
    with sync_playwright() as playwright:
        chromium = playwright.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            for size in [(1366, 860), (390, 844), (320, 640), (768, 1024)]:
                check(chromium, *size)
        finally:
            chromium.close()
