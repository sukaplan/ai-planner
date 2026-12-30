"""Run against the production planner at PLANNER_TEST_URL."""
import os
import shutil
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page(service_workers='block')
    page.goto(os.getenv('PLANNER_TEST_URL', 'http://localhost:3000'))
    page.evaluate("""() => localStorage.setItem('goodenough-v1', JSON.stringify({
      ai:false,last:'2027-02-01',profile:{areas:[],help:'stuck'},
      stats:{small:0,regular:0,restarts:0},events:[],goals:[{
        id:'date-test',title:'Test project',day:'2027-02-01',
        window:{kind:'range',day:'2027-02-01',end:'2027-02-03'},
        steps:[['First task',5],['Missed task',10],['Last task',10]],
        done:[true,false,false]
      }]
    }))""")
    page.reload()
    page.get_by_role('navigation').get_by_role('button',name='Progress',exact=True).click()
    page.get_by_role('button', name='Test project', exact=False).click()
    page.get_by_role('button', name='Edit Missed task',exact=True).click()
    page.get_by_label('Task date',exact=True).fill('2027-03-05')
    page.get_by_role('button',name='Save step',exact=True).click()
    page.reload()
    goal = page.evaluate("JSON.parse(localStorage.getItem('goodenough-v1')).goals[0]")
    assert goal['scheduled'] == {'1':'2027-03-05'}, goal
    assert goal['done'] == [True,False,False], goal
    assert goal['day'] == '2027-02-01'
    assert goal['window']['end'] == '2027-02-03'
    browser.close()
    print('PASS single task date persists without moving other steps or changing completion')
