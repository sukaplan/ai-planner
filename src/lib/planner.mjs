import { repeatingPlan } from './repeating.mjs'
export const pad = (n) => String(n).padStart(2, '0')
export const key = (d) =>
  [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
export const date = (k) => new Date(k + 'T12:00')
export const shift = (k, n) => {
  let d = date(k)
  d.setDate(d.getDate() + n)
  return key(d)
}
export const fmt = (k, options = { month: 'short', day: 'numeric' }) =>
  date(k).toLocaleDateString('en-US', options)
export const id = () => crypto.randomUUID()
export const goal = (title, steps, day) => ({
  id: id(),
  title,
  steps,
  day,
  at: 0,
  skips: 0,
})
export function seed(day) {
  return {
    last: day,
    stats: { regular: 0, small: 0, restarts: 0 },
    goals: [
      {
        ...goal(
          'Daily sketching',
          [
            ['Sketch your coffee cup', 10, 'Draw just the outline of the cup'],
            ['Add shadows under the handle', 5],
            ['Sketch a different object', 10],
          ],
          day,
        ),
        demo: true,
      },
      {
        ...goal(
          'Read more',
          [
            ['Read a chapter', 15, 'Read the first paragraph'],
            ['Choose the next chapter', 5],
          ],
          shift(day, 1),
        ),
        demo: true,
      },
    ],
    events: [
      ['10:00', 'Pilates class'],
      ['14:30', 'Dentist appointment'],
      ['18:00', 'Dinner with Emma'],
      ['11:00', 'Library visit', 2],
      ['12:30', 'Lunch with Jo', 4],
    ].map(([time, title, n = 0]) => ({
      time,
      title,
      day: shift(day, n),
      id: id(),
      demo: true,
    })),
  }
}

const iso = /\b\d{4}-\d\d-\d\d\b/
const monthName =
  /jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?/
const monthDay = new RegExp(
  String.raw`\b(${monthName.source})\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?\b`,
  'i',
)
const dayMonth = new RegExp(
  String.raw`\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(${monthName.source})\b(?:,? (\d{4}))?`,
  'i',
)
function monthNumber(month) {
  return (
    'jan feb mar apr may jun jul aug sep oct nov dec'
      .split(' ')
      .indexOf(month.toLowerCase().slice(0, 3)) + 1
  )
}
const numberWords = {
  a: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
}
const weekday =
  /\b(?:(next|this) )?(mon(?:day)?|tue(?:sday|s)?|wed(?:nesday)?|thu(?:rsday|rs)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/i
const relative =
  /\b(day after tomorrow|today|tonight|tomorrow|tmrw|next week|in (\d{1,3}|a|one|two|three|four|five|six|seven|eight|nine|ten) (day|week)s?)\b/i

function parseDay(input, base) {
  const exact = input.match(iso)
  if (exact)
    return {
      day: key(date(exact[0])) === exact[0] ? exact[0] : '',
      tag: exact[0],
    }
  const reversed = input.match(dayMonth)
  const named =
    input.match(monthDay) ||
    (reversed && [reversed[0], reversed[2], reversed[1], reversed[3]])
  if (named) {
    const [, month, n, year] = named
    const m = monthNumber(month)
    const suffix = '-' + pad(m) + '-' + pad(n)
    const y = Number(base.slice(0, 4))
    const day = (year || y + (suffix < base.slice(4))) + suffix
    return { day: key(date(day)) === day ? day : '', tag: named[0] }
  }
  const when = input.match(relative)
  if (when) {
    const word = when[2]?.toLowerCase()
    const units = Number(word) || numberWords[word]
    const offset = when[2]
      ? units * (when[3].toLowerCase() === 'day' ? 1 : 7)
      : {
          'day after tomorrow': 2,
          today: 0,
          tonight: 0,
          tomorrow: 1,
          tmrw: 1,
          'next week': 7,
        }[when[1].toLowerCase()]
    return { day: shift(base, offset), tag: when[0] }
  }
  const week = input.match(weekday)
  if (week) {
    const index = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(
      week[2].toLowerCase().slice(0, 3),
    )
    const delta = (index - date(base).getDay() + 7) % 7
    return {
      day: shift(base, delta || (/^next$/i.test(week[1]) ? 7 : 0)),
      tag: week[0],
    }
  }
  return { day: base, tag: '' }
}

export function flexibleDay(input, base) {
  const { day, tag } = parseDay(input, base)
  // The target date for a flexible goal is not the date to begin working on it.
  if (
    tag &&
    /\b(?:by|before|until|due|deadline)\s*$/i.test(
      input.slice(0, input.indexOf(tag)),
    )
  )
    return base
  return day && day > base ? day : base
}

const endpoint = [iso, monthDay, dayMonth, weekday, /\b(?:today|tomorrow)\b/]
  .map((re) => re.source)
  .join('|')
const span = new RegExp(
  String.raw`(?<start>${endpoint})\s*(?:[-–—]|\b(?:to|through|until|and)\b)\s*(?<finish>${endpoint}|\d{1,2}(?:st|nd|rd|th)?(?:,? \d{4})?\b)`,
  'i',
)
const duration = new RegExp(
  String.raw`\bfor (?:the next )?(\d{1,3}|${Object.keys(numberWords).join('|')}) (day|week|month)s?\b`,
  'i',
)
const monthOnly = new RegExp(
  String.raw`\b(?:in|during|throughout|for|starting|from|all(?: of)?|the month of)\s+(${monthName.source})\b(?:\s+(\d{4})\b)?`,
  'i',
)
const monthYear = new RegExp(
  String.raw`\b(${monthName.source})\s+(\d{4})\b`,
  'i',
)
const monthSpan = new RegExp(
  String.raw`\b(${monthName.source})(?: (\d{4}))?\s*(?:[-–—]|\b(?:to|through|until)\b)\s*(${monthName.source})\b(?: (\d{4})\b)?`,
  'i',
)

function calendarMonth(input, base) {
  const relative = input.match(/\b(this|next) month\b/i)
  const named = input.match(monthOnly) || input.match(monthYear)
  if (!relative && !named) return null
  const d = date(base)
  d.setDate(1)
  if (relative) {
    if (/next/i.test(relative[1])) d.setMonth(d.getMonth() + 1)
  } else {
    const m = monthNumber(named[1]) - 1
    const year = Number(named[2]) || d.getFullYear() + (m < d.getMonth())
    d.setFullYear(year, m, 1)
  }
  const day = key(d)
  d.setMonth(d.getMonth() + 1, 0)
  return { kind: 'month', day, end: key(d) }
}

function parseSpan(input, base) {
  const match = input.match(span)
  if (
    !match ||
    (/\band\b/i.test(match[0]) &&
      !/\bbetween\s*$/i.test(input.slice(0, match.index)))
  )
    return null
  let { start, finish } = match.groups
  const first = start.match(monthDay)
  // A shortened second date inherits the month, as in “May 2–15, 2027”.
  if (/^\d{1,2}(?!\d)/.test(finish) && !dayMonth.test(finish)) {
    if (!first) return null
    finish = first[1] + ' ' + finish
  }
  const last = finish.match(monthDay)
  if (first && !first[3] && last?.[3]) {
    start +=
      ' ' + (Number(last[3]) - (monthNumber(last[1]) < monthNumber(first[1])))
  }
  const day = parseDay(start, base).day
  if (!day) return null
  if (
    first &&
    last &&
    !last[3] &&
    monthNumber(last[1]) === monthNumber(first[1])
  ) {
    finish += ' ' + day.slice(0, 4)
  }
  const end = parseDay(
    finish,
    /^(today|tomorrow)$/i.test(finish) ? base : day,
  ).day
  return end > day ? { kind: 'range', day, end } : null
}

// Windows are inclusive. A single date, deadline, or appointment stays
// with its usual capture flow, rather than taking up a whole month.
export function inferWindow(text, base) {
  const input = text.trim().replace(/\s+/g, ' ')
  if (
    /\b(?:deadline|due|before|by|appointment|meeting|reservation|flight|interview|birthday)\b/i.test(
      input,
    ) ||
    /^(?:dentist|doctor|lunch|dinner|brunch|coffee|call|conference|concert|webinar|exam|haircut|party|checkup)\b/i.test(
      input,
    ) ||
    parseEvent(input, base)
  )
    return null
  const explicit = parseSpan(input, base)
  if (explicit) return explicit
  const when = parseDay(input, base)
  const months = input.match(monthSpan)
  if (months && !when.tag) {
    const [, from, startYear, to, endYear] = months
    const year =
      startYear ||
      (endYear && Number(endYear) - (monthNumber(to) < monthNumber(from)))
    const { day } = calendarMonth('in ' + from + ' ' + (year || ''), base)
    const { end } = calendarMonth('in ' + to + ' ' + (endYear || ''), day)
    return end > day ? { kind: 'range', day, end } : null
  }
  const month = calendarMonth(input, base)
  const length = input.match(duration)
  if (!length) return when.tag ? null : month
  const n = Number(length[1]) || numberWords[length[1].toLowerCase()]
  const day = when.tag ? when.day : month?.day || base
  if (!n || !day) return null
  const unit = length[2].toLowerCase()
  if (unit !== 'month')
    return {
      kind: 'range',
      day,
      end: shift(day, n * (unit === 'week' ? 7 : 1) - 1),
    }
  const d = date(day)
  const startDate = d.getDate()
  d.setMonth(d.getMonth() + n, 1)
  d.setDate(startDate)
  // Clamp a month starting on the 29th–31st to the end of a shorter month.
  d.setDate(d.getDate() === startDate ? startDate - 1 : 0)
  return { kind: 'range', day, end: key(d) }
}

function parseTime(input) {
  const clock =
    input.match(/\b(\d{1,2})(?::(\d\d)(?:\s*([ap]m))?|\s*([ap]m))\b/i) ||
    input.match(
      /\bat (\d{1,2})\b(?![.:/-]|\s*(?:minutes?|mins?|hours?|hrs?|times)\b)/i,
    )
  if (!clock) {
    const named = input.match(/\b(noon|midnight)\b/i)
    if (named)
      return { time: /noon/i.test(named[0]) ? '12:00' : '00:00', tag: named[0] }
    return { time: '', tag: '' }
  }
  const mer = (clock[3] || clock[4])?.toLowerCase()
  const hr = Number(clock[1]),
    min = clock[2] || '00'
  if (hr > 23 || Number(min) > 59 || (mer && (!hr || hr > 12)))
    return { time: '', tag: '' }
  return {
    time: pad(mer ? (hr % 12) + (mer === 'pm' ? 12 : 0) : hr) + ':' + min,
    tag: clock[0],
  }
}

export function parseEvent(input, base, dateSelected = false) {
  const when = parseDay(input, base),
    clock = parseTime(input)
  const action =
    /\b(prepare for|schedule|reschedule|cancel|find|book|arrange|plan|set up|make|organize|organise)\b/i.test(
      input,
    )
  const fixed =
    /\b(appointment|meeting|interview|deadline|reservation|conference|flight|webinar|birthday)\b/i.test(
      input,
    )
  const tentative =
    /\b(i (?:want|need|plan|would like) to|start|learn|practice|study|clean|write|apply|finish|try|buy|work on|remind me to|pick up|email|send|pay|go to the gym)\b/i.test(
      input,
    )
  const event =
    /\b(class|coffee|dentist|doctor|lunch|breakfast|brunch|dinner|catch up|call|drinks|party|concert|therapy|pilates|yoga|meet|exam|checkup|haircut|visit)\b/i.test(
      input,
    )
  if (
    !clock.time &&
    ((!when.tag && !dateSelected) || action || tentative || (!fixed && !event))
  )
    return
  let title = input
  for (const tag of [clock.tag, when.tag]) {
    if (!tag) continue
    const start = title.indexOf(tag)
    if (start < 0) continue
    title =
      title.slice(0, start).replace(/\b(at|on|by|for|from|the)\s*$/i, '') +
      ' ' +
      title.slice(start + tag.length)
  }
  title = title
    .replace(/^[\s,.:–-]+|[\s,.:–-]+$/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^remind me (?:to |about )?/i, '')
  return { title: title || input, time: clock.time, day: when.day }
}

// Match a request for help, not a goal that happens to mention a topic.
const helpCues = [
  [
    'break',
    /\b(?:doom ?scroll(?:ing)?|(?:keep|stop) scrolling|stop picking (?:at )?(?:my )?(?:skin|face|acne)|skin picking|pick(?:ing|ed)? (?:at )?my (?:skin|face|acne)|(?:keep|stop) checking my phone|on autopilot|switch off|need a break)\b/,
  ],
  [
    'rumination',
    /\b(?:spiral(?:ing|ling)?|ruminat(?:e|ing|ion)|unlucky|nothing (?:good|works|ever goes right)|wasting my life|overthink(?:ing)?|can'?t stop thinking|mind is racing|thoughts keep looping)\b/,
  ],
  [
    'energy',
    /\b(?:exhausted|drained|tired|burnt out|burned out|(?:no|low|low on|out of) energy|don'?t have (?:the )?energy)\b/,
  ],
  [
    'overwhelm',
    /\b(?:overwhelm(?:ed|ing)?|too much (?:to do|on my plate)|too many tasks|everything feels (?:like )?too much)\b/,
  ],
  [
    'focus',
    /\b(?:can'?t (?:stay focused|focus|concentrate)|distracted|losing focus|mind keeps wandering|help me focus)\b/,
  ],
  [
    'motivation',
    /\b(?:unmotivated|(?:no|low|lost(?: my)?|need) motivation|can'?t get motivated|not motivated|don'?t feel like (?:starting|doing anything))\b/,
  ],
  [
    'stuck',
    /\b(?:stuck|can'?t (?:get started|start)|don'?t know where to (?:start|begin)|procrastinating)\b/,
  ],
]

export function supportMode(s) {
  const text = s.trim().toLowerCase().replaceAll('’', "'").replace(/\s+/g, ' ')
  if (
    /^(?:i(?:'m|'ve|m| am| feel| keep| can'?t| picked| need| have| don'?t| lost| want to (?:switch off|stop (?:scrolling|picking|doom ?scrolling|overthinking)))|my|nothing|help me|everything)\b/.test(
      text,
    ) ||
    /^(?:stuck|overwhelmed|low energy|unmotivated|need a break|switch off|doom ?scrolling|skin picking|ruminating|overthinking|can'?t focus)[.!?]*$/.test(
      text,
    )
  ) {
    for (const [mode, cue] of helpCues) {
      if (cue.test(text)) return mode
    }
  }
  return returnIntent(text) ? 'restart' : ''
}

export const support = (s) => Boolean(supportMode(s))
export const jobApplication =
  /\b(?:apply(?:ing)?\b.{0,40}\b(?:jobs?|positions?|roles?)|job (?:applications?|search|hunt(?:ing)?)|(?:look(?:ing)? for|find) (?:a |new )?jobs?)\b/i
export const returnIntent = (s) =>
  !(
    jobApplication.test(s) &&
    /\b(?:get|go) back (?:to|into) applying\b/i.test(s)
  ) &&
  /haven['’]?t|have not (?:done|been)|(?:fell|fallen) (?:off|behind)|restart|get back (?:on|to|into)|start (?:again|over)|been (?:a |two |three |\d+ )?(?:week|month)|out of (?:the |my )?routine|missed .*week|back on track|lost (?:my )?(?:momentum|routine)|off track|pick (?:it |this )?back up/i.test(
    s,
  )
export const progress = (s) =>
  /^\s*(?:i(?:['’]ve| have)? )?(?:just |already |finally )?(?:did(?! not)|done|completed|sent|finished|found|wrote|booked|applied|ran|went|sketched|made|started|chose|picked(?! (?:at )?my (?:skin|acne|face))|submitted|bought|called|emailed|paid|cleaned|studied|practi[cs]ed|walked|exercised|worked out|drew|painted|wrapped up)\b|^\s*i(?:['’]ve| have)? (?:just |already |finally )?read\b/i.test(
    s,
  )
const languagePattern =
  /\b(?:languages?|french|german|spanish|italian|korean|japanese|mandarin|portuguese|chinese|english|arabic|turkish|greek|dutch|hindi|russian|swedish|polish|vietnamese|thai|cantonese|swahili|norwegian|danish|finnish|ukrainian|hebrew|persian|urdu|bengali|indonesian)\b/i
const patterns = [
  [
    /\b(?:moving|move (?:to|house|out|in))\b/i,
    'Choose a moving date range',
    'List the essentials to take',
    'Pack one small box',
    'Compare transport options',
  ],
  [
    /\b(?:meal prep|cook|eat (?:better|healthier)|meal plan)\b/i,
    'Choose one easy meal',
    'Check what you already have',
    'List the missing ingredients',
    'Prepare one portion',
  ],
  [
    /\b(?:sleep|bedtime|wake up)\b/i,
    'Choose a realistic wake-up time',
    'Set a wind-down reminder',
    'Leave your phone away from the bed',
  ],
  [
    /\b(?:piano|guitar|violin|ukulele|drums)\b/i,
    'Choose one short piece',
    'Find a beginner exercise for it',
    'Practice the first few notes slowly',
    'Try one more phrase',
  ],
  [
    /\b(?:meditat\w*|mindfulness)\b/i,
    'Find a quiet seat',
    'Notice your breathing for a minute',
    'Choose a time to try again',
  ],
  [
    /\b(?:business|startup|side hustle)\b/i,
    'Describe one customer and their problem',
    'Outline one simple offer',
    'Ask one potential customer for feedback',
  ],
  [
    /\b(?:coding|programming|javascript|python|build an? app)\b/i,
    'Choose one tiny project',
    'Find a beginner example',
    'Run the example',
    'Make one small change',
  ],
  [
    /\b(?:plan|organize|throw|host)\b.*\b(?:party|birthday|event|wedding)\b/i,
    'Pick a date range',
    'Set a spending limit',
    'Draft a guest list',
    'Choose a venue',
    'Send invitations',
  ],
  [
    /driv.*(licen|test|lesson)/i,
    'Check local licensing requirements',
    'List the documents you need',
    'Find a nearby driving school',
    'Book your first session',
  ],
  [
    /\bmaster[’' ]?s\b|universit|college|grad school/i,
    'Find three programs that interest you',
    'Check each application deadline',
    'List the required documents',
    'Draft your personal statement',
    'Review and submit your application',
  ],
  [
    /\bcv\b|résumé|\bresume\b|\bjob(s| hunting)?\b/i,
    'Write three rough points about your latest role',
    'Add one concrete result',
    'Edit your CV for one opening',
    'Proofread and send it',
  ],
  [
    /gym|work ?out|\bfit(ter|ness)?\b|exercise|stronger/i,
    'Choose a short routine you enjoy',
    'Set out your workout clothes',
    'Try a short warm-up',
    'Repeat the routine on a day that works',
  ],
  [
    /\brunning\b|\brun\b|\b(?:5|10)k\b|marathon/i,
    'Pick a short, familiar route',
    'Set out your shoes',
    'Try a gentle walk and jog',
    'Choose your next outing',
  ],
  [
    /clean|tidy|declutter|organi.e (my|the)/i,
    'Pick one small surface',
    'Put away five things',
    'Clear that surface',
    'Choose another small area',
  ],
  [languagePattern],
  [
    /portfolio|website/i,
    'Pick one example you like',
    'Outline the main sections',
    'Draft the introduction',
    'Share a first version for feedback',
  ],
  [
    /\bskin(?:care)?\b|acne/i,
    'Note what you currently use',
    'List one concern to discuss',
    'Find a time to speak with a dermatologist',
  ],
  [
    /\bread\b|reading/i,
    'Choose a book and put it within reach',
    'Read the first two pages',
    'Choose your next reading time',
  ],
  [
    /\bdraw(?:ing)?\b|sketch|paint/i,
    'Pick one object nearby',
    'Draw its outline',
    'Add a few shadows',
  ],
  [
    /budget|save (?:money|up|[$£€0-9])|saving|finances/i,
    'Choose a savings target',
    'Review one week of spending',
    'Pick a realistic weekly amount',
  ],
  [
    /travel|trip|vacation/i,
    'Pick a date range',
    'Set a rough budget',
    'Compare two travel options',
    'Check booking requirements',
  ],
  [
    /write|essay|thesis|novel|writing|report/i,
    'Write a rough opening sentence',
    'Outline three key points',
    'Draft one section',
    'Read through and revise',
  ],
  [
    /study|exam|studying/i,
    'Choose one topic to review',
    'Recall what you know without notes',
    'Check your gaps',
    'Try one practice question',
  ],
]
function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function jobPlan(text) {
  const germany = /\b(?:germany|deutschland|german jobs)\b/i.test(text)
  const regular =
    /\b(?:regularly|every|consistently|weekly|daily|routine|habit)\b/i.test(
      text,
    )
  const title = capitalize(
    text
      .replace(
        /^(?:(?:go|get) back (?:to|into) |start |resume )?apply(?:ing)? (?:for |to )?jobs?\b/i,
        'apply for jobs',
      )
      .replace(/\b(?:in|at|to) (?:germany|deutschland)\b/i, 'in Germany')
      .replace(/\s+/g, ' '),
  ).slice(0, 110)
  const steps = [
    [
      germany
        ? 'Save one job opening in Germany'
        : 'Save one promising job opening',
      5,
      germany ? 'Open a job board and filter by Germany' : 'Open a job board',
    ],
    [
      germany
        ? 'Check the language and work eligibility requirements'
        : 'Pick two requirements that match your experience',
      5,
      'Read the first requirement',
    ],
    ['Tailor two CV points to the role', 10, 'Open your current CV'],
    ['Review and send one application', 10, 'Open the application form'],
  ]
  if (regular)
    steps.push([
      'Choose a weekly time for the next application',
      5,
      'Pick a day that usually works',
    ])
  return { title, steps }
}

export function localPlan(s) {
  const repeating = repeatingPlan(s)
  if (repeating) return repeating
  const clean = s
    .trim()
    .replace(
      /^(?:please )?(?:i (?:really )?(?:need|want|have|would like|plan|hope|aim) to |i['’]d (?:like|love) to |my goal is (?:to )?|remind me to )/i,
      '',
    )
    .replace(/\.$/, '')
    .trim()
  const text = clean || s.trim() || 'New goal'
  const title = capitalize(text.replace(/\s+/g, ' ')).slice(0, 110)
  const sequence = text
    .split(/,?\s+(?:and )?then\s+|\s*(?:[;\n]|->|→)\s*/i)
    .map((a) => a.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, ''))
    .filter(Boolean)
    .slice(0, 6)
  const match = patterns.find(([re]) => re.test(text))
  const simple =
    /^(?:call|buy|book|pay|email|send|pick up|ask|text|take|wash|order|schedule|arrange|cancel|make an appointment|return|bring|submit|sign|check|water|feed|drop off|collect|print|renew|refill|reply to|remind|contact|go to|walk|sign up)\b/i.test(
      text,
    )
  let actions,
    generic = false
  if (sequence.length > 1)
    actions = sequence.map((a) => capitalize(a).slice(0, 110))
  else if (jobApplication.test(text) && !simple) return jobPlan(text)
  else if (simple) actions = [title]
  else if (match?.[0] === languagePattern) {
    return {
      title,
      language: true,
      steps: [
        [
          'Learn three greetings and use them in a short dialogue',
          10,
          'Say hello in your target language',
        ],
        [
          'Introduce yourself aloud in three sentences without notes',
          10,
          'Say “My name is…” in your target language',
        ],
        [
          'Act out ordering a drink and asking the price',
          10,
          'Say the name of your favorite drink',
        ],
        [
          'Record a café conversation from memory and correct one phrase',
          15,
          'Repeat one greeting from memory',
        ],
      ],
    }
  } else if (match) actions = match.slice(1)
  else if (/\blegos?\b/i.test(text)) {
    return {
      title: title.replace(/\blego\b/gi, 'LEGO'),
      generic: true,
      steps: [
        [
          'Build a tiny LEGO house or sketch its bricks on paper',
          5,
          'Draw the outline of a door',
        ],
        [
          'Use spare or borrowed bricks to add a door and roof',
          10,
          'Find two bricks for the doorway',
        ],
        [
          'Rebuild your house from memory and change one detail',
          15,
          'Connect the first two bricks',
        ],
      ],
    }
  } else if (/^(?:learn|improve|get better at|practice|master)\b/i.test(text)) {
    generic = true
    const topic = text
      .replace(
        /^(?:learn (?:to )?|improve |get better at |practice |master )/i,
        '',
      )
      .slice(0, 65)
    actions = [
      'Try the first exercise in a short lesson on ' + topic,
      'Compare your attempt to the lesson and fix one detail',
      'Repeat it without looking',
      'Try a slightly harder example',
    ]
  } else {
    const topic = title
      .replace(
        /^(?:start|try|take up|explore|get into) (?:a |an )?(?:new )?/i,
        '',
      )
      .replace(/ (?:as (?:a )?(?:new )?)?hobby$/i, '')
      .slice(0, 60)
    if (!topic || /^(?:a |new )?hobby$/i.test(topic)) {
      return {
        title,
        generic: true,
        steps: [
          [
            'List two hobbies you’re curious about',
            3,
            'Name one thing you enjoy watching others do',
          ],
          [
            'Pick one you can try with what you have',
            5,
            'Check what supplies you already own',
          ],
          [
            'Follow the first exercise in a beginner tutorial',
            15,
            'Find one beginner tutorial',
          ],
        ],
      }
    }
    return {
      title,
      generic: true,
      steps: [
        [
          'Follow a beginner guide and try one “' + topic + '” exercise',
          5,
          'Search for “' + topic + '”',
        ],
        [
          'Repeat the exercise and correct one detail',
          5,
          'Check your first attempt against the guide',
        ],
        [
          'Try a variation without looking at the guide',
          10,
          'Open the saved example',
        ],
      ],
    }
  }
  return {
    title,
    ...(generic && { generic }),
    steps: actions.map((a, i) => [a, i === 0 ? 5 : 10, tiny(a)]),
  }
}
export function tiny(s) {
  if (/write|draft|\blist\b|outline/i.test(s))
    return 'Write a single rough line'
  if (/\bread\b/i.test(s)) return 'Read one sentence'
  if (/find|check|compare|search/i.test(s)) return 'Open one relevant page'
  if (/workout|gym|jog|run\b/i.test(s)) return 'Put on your shoes'
  if (/^(?:call|book|email|text|contact)\b/i.test(s))
    return 'Pull up the contact details'
  if (/choose|pick/i.test(s)) return 'Name one option'
  if (/clean|tidy|put away/i.test(s)) return 'Move just one item'
  return 'Spend just one minute on this step'
}

// Each time window retains four discounted counts, never the underlying activities.
export const windowFor = (hour) =>
  hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'
export function observe(history = {}, window, small, completed) {
  const counts = (history[window] || [0, 0, 0, 0]).map(
    (n) => Math.round(n * 95) / 100,
  )
  counts[(small ? 2 : 0) + (completed ? 0 : 1)]++
  return { ...history, [window]: counts }
}
export function recommendation(history = {}, window) {
  const [full, delayed, small, postponed] = history[window] || [0, 0, 0, 0]
  // Compare posterior means with a neutral Beta(1,1) prior for each size.
  const evidence = full + delayed + small + postponed
  const diff =
    (small + 1) / (small + postponed + 2) - (full + 1) / (full + delayed + 2)
  if (evidence < 2.7 || Math.abs(diff) < 0.12) return { small: false, why: '' }
  return diff > 0
    ? {
        small: true,
        why:
          small > 0
            ? 'Small starts look promising this ' + window + '.'
            : 'Full steps have often been postponed around this time. Try a smaller start.',
      }
    : { small: false, why: 'A full step may fit this ' + window + '.' }
}
