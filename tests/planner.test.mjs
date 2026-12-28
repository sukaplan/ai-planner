import test from 'node:test'
import assert from 'node:assert/strict'
import {
  parseEvent,
  flexibleDay,
  inferWindow,
  localPlan,
  progress,
  support,
  returnIntent,
  shift,
  key,
  date,
  seed,
} from '../src/lib/planner.mjs'
const base = '2026-12-27'
test('event shorthand and calendar rollover', () => {
  for (const [text, title, time, day] of [
    ['Dentist Thursday 3pm', 'Dentist', '15:00', '2026-12-31'],
    ['Pilates tomorrow at 12:30 pm', 'Pilates', '12:30', '2026-12-28'],
    [
      'Meeting on January 12th, 2027 at 8:00 am',
      'Meeting',
      '08:00',
      '2027-01-12',
    ],
    ['Dentist 2027-01-12 at 14:30', 'Dentist', '14:30', '2027-01-12'],
    ['11am on Thursday Dentist', 'Dentist', '11:00', '2026-12-31'],
    ['Brunch Jan 2 at noon', 'Brunch', '12:00', '2027-01-02'],
    ['Call at 12am next Sunday', 'Call', '00:00', '2027-01-03'],
    ['Dinner with Jo Friday', 'Dinner with Jo', '', '2027-01-01'],
    ['Meeting in 2 weeks at 11:40', 'Meeting', '11:40', '2027-01-10'],
  ])
    assert.deepEqual(parseEvent(text, base), { day, time, title }, text)
})
test('ambiguous or invalid input never rolls into a different month or hour', () => {
  assert.equal(parseEvent('Dentist on February 30 at 09:00', base).day, '')
  assert.equal(parseEvent('Dentist on 2027-13-13 at 09:00', base).day, '')
  assert.equal(parseEvent('Meeting tomorrow at 17pm', base).time, '')
  assert.equal(parseEvent('Meeting tomorrow at 9:99', base).time, '')
})
test('flexible goals stay flexible', () => {
  for (const s of [
    'Book dentist appointment',
    'Study for my exam Thursday',
    'Start reading tomorrow',
    'Apply for a master’s program, the deadline is in March',
    'Sign up for class',
    'I want to exercise for 20 minutes every day',
    'Pay rent Jan 5',
  ])
    assert.equal(parseEvent(s, base), undefined, s)
  assert.equal(flexibleDay('Read in three days', base), '2026-12-30')
  assert.equal(flexibleDay('Read in 3 days', base), '2026-12-30')
  assert.equal(flexibleDay('Save money by Friday', base), base)
  assert.equal(flexibleDay('Study Friday', base), '2027-01-01')
  assert.equal(flexibleDay('Start tomorrow', base), '2026-12-28')
  assert.equal(flexibleDay('Start 2026-12-01', base), base)
})
test('local dates survive DST boundaries', () => {
  for (const k of ['2027-03-14', '2027-11-07', '2027-01-01']) {
    assert.equal(key(date(k)), k)
    assert.equal(shift(shift(k, 1), -1), k)
  }
})
test('restart, support, and progress cues', () => {
  for (const s of [
    'I haven’t done anything in two weeks',
    'Get back on my plan',
    'I fell behind',
    'I lost momentum',
  ])
    assert.ok(returnIntent(s))
  for (const s of [
    'I’m stuck',
    'I picked my skin',
    'I keep doomscrolling',
    'I feel like nothing good happens',
  ])
    assert.ok(support(s))
  for (const s of [
    'I found two universities',
    'I just read 5 pages',
    'done',
    'I’ve finished the introduction',
  ])
    assert.ok(progress(s))
  for (const s of [
    'Read 5 pages',
    'I picked my skin',
    'I did not start',
    'I want to write a book',
  ])
    assert.ok(!progress(s))
})
test('explicit process wins over templates, short tasks stay short', () => {
  assert.deepEqual(
    localPlan('I need to call Emma, then write a report').steps.map(
      (s) => s[0],
    ),
    ['Call Emma', 'Write a report'],
  )
  assert.equal(localPlan('Book a gym class').steps.length, 1)
  assert.equal(
    localPlan('I want to apply for my master’s').steps[0][0],
    'Find three programs that interest you',
  )
  assert.match(localPlan('learn to dance').steps[0][0], /dance/)
})
test('a LEGO hobby has a concrete starting point before acquiring bricks', () => {
  const plan = localPlan('I want to start a new lego hobby')
  assert.equal(plan.generic, true)
  assert.equal(plan.title, 'Start a new LEGO hobby')
  assert.match(plan.steps[0][0], /Build a tiny LEGO house/)
  assert.match(plan.steps[1][0], /borrowed bricks/)
  assert.match(plan.steps[2][2], /first two bricks/)
  assert.doesNotMatch(JSON.stringify(plan), /five minutes/i)
})
test('untaught hobbies are flagged for AI without overriding explicit plans', () => {
  for (const text of ['Try pottery', 'Start a new archery hobby', 'Origami']) {
    const plan = localPlan(text)
    assert.equal(plan.generic, true)
    assert.match(plan.steps[0][0], /pottery|archery|origami/i)
    assert.doesNotMatch(JSON.stringify(plan), /five minutes/i)
  }
  assert.match(localPlan('Start a new hobby').steps[0][0], /two hobbies/)
  for (const text of [
    'Buy LEGO bricks',
    'Practice drawing',
    'Choose bricks then build a model',
  ]) {
    assert.ok(!localPlan(text).generic)
  }
  assert.equal(localPlan('Buy LEGO bricks').steps.length, 1)
})
test('language goals include four practice outcomes with concrete small alternatives', () => {
  for (const text of [
    'Learn a language',
    'I want to learn French',
    'Practice Turkish',
  ]) {
    const plan = localPlan(text)
    assert.equal(plan.language, true)
    assert.equal(plan.steps.length, 4)
    assert.match(plan.steps[0][0], /three greetings.*dialogue/)
    assert.match(plan.steps[1][0], /three sentences/)
    assert.match(plan.steps[2][0], /ordering a drink/)
    assert.match(plan.steps[3][0], /conversation from memory/)
    for (const [, minutes, backup] of plan.steps) {
      assert.ok(minutes > 0)
      assert.match(backup, /^(Say|Repeat)/)
    }
  }
  assert.equal(localPlan('Book a French class').steps.length, 1)
  assert.ok(!localPlan('Call a French tutor').language)
  assert.ok(!localPlan('Learn French then try Spanish').language)
  assert.ok(localPlan('Improve pottery').generic)
  assert.ok(localPlan('Learn to dance').generic)
})
test('bounded plan and demo data', () => {
  for (const s of [
    'I want to run a 5k',
    'Write an essay',
    'Learn a new hobby',
    'x'.repeat(500),
    'action;'.repeat(30),
  ]) {
    const plan = localPlan(s)
    assert.ok(plan.title.length <= 110)
    assert.ok(plan.steps.length <= 6 && plan.steps.length > 0)
    assert.ok(
      plan.steps.every(
        ([action, minutes, tiny]) => action && minutes > 0 && tiny,
      ),
    )
  }
  const { goals, events } = seed(base)
  assert.ok([...goals, ...events].every((x) => x.demo))
  assert.equal(
    new Set([...goals, ...events].map((x) => x.id)).size,
    goals.length + events.length,
  )
})

import { observe, recommendation, windowFor } from '../src/lib/planner.mjs'
test('adaptive suggestions stay local to time of day and respond to changing outcomes', () => {
  let profile = {}
  const period = windowFor(9)
  for (let i = 0; i < 2; i++) profile = observe(profile, period, false, false)
  assert.equal(recommendation(profile, period).small, false)
  profile = observe(profile, period, true, true)
  assert.equal(recommendation(profile, period).small, true)
  assert.equal(recommendation(profile, windowFor(20)).small, false)
  for (let i = 0; i < 100; i++) profile = observe(profile, period, false, true)
  assert.equal(recommendation(profile, period).small, false)
  assert.equal(JSON.stringify(profile).length < 50, true)
})

test('returning to job applications creates a fresh, specific plan', () => {
  const s = 'i want to go back to applying jobs at germany regularly'
  assert.equal(returnIntent(s), false)
  assert.equal(returnIntent(s.replace('go back', 'get back')), false)
  assert.equal(parseEvent(s, base), undefined)
  const { title, steps } = localPlan(s)
  assert.equal(title, 'Apply for jobs in Germany regularly')
  assert.match(steps[0][0], /Germany/)
  assert.match(steps[0][2], /filter/)
  assert.ok(steps.some(([text]) => /CV/.test(text)))
  assert.ok(steps.some(([text]) => /send.*application/.test(text)))
  assert.match(steps.at(-1)[0], /weekly/)
  assert.doesNotMatch(
    JSON.stringify(localPlan('Apply for jobs in Spain')),
    /Germany/,
  )
  assert.equal(
    localPlan('Update my CV').steps[0][0],
    'Write three rough points about your latest role',
  )
})

test('whole months start on the first, including leap years and year rollover', () => {
  for (const [text, day, end] of [
    ['Study in March 2027', '2027-03-01', '2027-03-31'],
    ['March 2027', '2027-03-01', '2027-03-31'],
    ['Run in May', '2027-05-01', '2027-05-31'],
    ['Practice French throughout February 2028', '2028-02-01', '2028-02-29'],
    ['Read next month', '2027-01-01', '2027-01-31'],
    ['Apply for jobs this month', '2026-12-01', '2026-12-31'],
  ])
    assert.deepEqual(inferWindow(text, base), { kind: 'month', day, end }, text)
})

test('custom windows have inclusive endpoints', () => {
  for (const [text, day, end] of [
    ['Focus from November through February 2028', '2027-11-01', '2028-02-29'],
    ['Practice 1 February to 15 February', '2027-02-01', '2027-02-15'],
    ['Practice from December 29 to January 12', '2026-12-29', '2027-01-12'],
    ['Practice Jan 15–31, 2027', '2027-01-15', '2027-01-31'],
    ['Work out between Feb 3 and Feb 20', '2027-02-03', '2027-02-20'],
    ['Travel 2027-01-01 through 2027-02-02', '2027-01-01', '2027-02-02'],
    ['Study Monday to Friday', '2026-12-28', '2027-01-01'],
    ['Practice for two weeks', '2026-12-27', '2027-01-09'],
    [
      'Practice for the next 2 weeks starting tomorrow',
      '2026-12-28',
      '2027-01-10',
    ],
    ['Read for a month starting February 1', '2027-02-01', '2027-02-28'],
    ['Read for a month starting January 31', '2027-01-31', '2027-02-28'],
    ['Apply for a month starting February 3', '2027-02-03', '2027-03-02'],
    ['Run for 3 days starting March 13, 2027', '2027-03-13', '2027-03-15'],
  ])
    assert.deepEqual(inferWindow(text, base), { kind: 'range', day, end }, text)
})

test('deadlines, individual dates, fixed events, and invalid dates stay out of windows', () => {
  for (const input of [
    'Submit by March 2027',
    'The application deadline is in March',
    'Prepare on 12 February 2027',
    'Finish before next month',
    'Dinner with Emma next month',
    'Dentist in January',
    'Job interview this month',
    'Meeting on Monday at 3pm',
    'Build my portfolio on February 12',
    'Start March 13th, 2027',
    'I may go outside',
    'Read for 0 weeks',
    'Start in two weeks',
    'Draw for a month starting February 30',
    'Run July 7–2',
    'Read 2027-11-11 to 2027-02-03',
    'Do this on Monday and Thursday',
  ])
    assert.equal(inferWindow(input, base), null, input)
})

test('explicit dates support appointment shorthand without making a task a fixed event', () => {
  assert.deepEqual(parseEvent('Dentist', '2027-04-15', true), {
    title: 'Dentist',
    day: '2027-04-15',
    time: '',
  })
  assert.equal(
    parseEvent('Book a dentist appointment', '2027-04-15', true),
    undefined,
  )
})
