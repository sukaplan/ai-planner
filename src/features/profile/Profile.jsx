import React, { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CalendarCheck,
  Sprout,
  CloudSun,
  Shuffle,
  Footprints,
} from 'lucide-react'
import './profile.css'

export const areas = [
  [
    'Career',
    'Apply for a new role',
    'M5 12h30q3 0 3 3v17q0 3-3 3H5q-3 0-3-3V15q0-3 3-3ZM14 12V8q0-3 3-3h6q3 0 3 3v4M3 18q17 13 34 0M17 23v5h6v-5Z',
  ],
  [
    'Health',
    'Build an exercise routine',
    'M20 35Q-6 16 7 7Q15 2 20 12Q28 1 35 9Q43 18 20 35ZM5 20h8l3-6 5 12 4-8 2 2h7',
  ],
  [
    'Learning',
    'Learn a language',
    'M20 11Q12 5 3 7L4 30Q12 29 20 34Q28 29 36 30L37 7Q28 5 20 11V34M7 12l8 2m-8 3 8 2m10-5 8-2m-8 7 8-2',
  ],
  [
    'Creativity',
    'Practice drawing',
    'M6 33L9 24 28 5Q30 3 32 5L35 8Q37 10 35 12L16 31 6 33M9 24L16 31M25 8L32 15M12 28L28 12M5 9V19M1 14h8M29 24v13M23 31h12',
  ],
  [
    'Home',
    'Declutter a room',
    'M3 19L20 4L37 19M7 16V35H33V16M16 35V24H24V35M20 19Q11 13 18 13L20 15Q28 9 20 19Z',
  ],
  [
    'Finances',
    'Plan a monthly budget',
    'M6 12L30 4L33 12M7 12H34Q37 12 37 15V32Q37 35 34 35H7Q3 35 3 31V16Q3 12 7 12ZM37 20H27Q21 24 27 28H37ZM28 24h1',
  ],
]
const pages = [
  ['What would you', 'like to focus on?', 'Your picks appear in Quick start on Today.', areas],
  [
    'How do you like',
    'to begin?',
    'Choose how much to take on at once.',
    [
      ['A small start', 'Two minutes to get moving', Footprints, 'small'],
      ['A full step', 'A checklist of manageable actions', Check, 'full'],
      ['Let it adapt', 'Adjust to what works for me', Shuffle, 'adaptive'],
    ],
  ],
  [
    'Where could you',
    'use a little help?',
    'Keep your preferred support close at hand.',
    [
      ['Getting started', 'Make a difficult task smaller', Sprout, 'stuck'],
      [
        'Getting back on track',
        'Ease back in after a break',
        CalendarCheck,
        'restart',
      ],
      ['Switching off', 'Pause a thought or take a break', CloudSun, 'break'],
    ],
  ],
]
function Landscape() {
  return (
    <svg
      className="landscape"
      viewBox="0 0 320 194"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <g id="fir">
          <path d="M0 1v51M0 0l-5 12 5-4 5 5L0 0m0 9-8 15 8-6 8 5L0 9m-3 12-7 12 10-5 10 5-7-12M-5 32l-7 11 12-6 12 6-7-11" />
          <path d="M-2 39l-9 12 11-4 11 4-9-12" />
        </g>
      </defs>
      <path d="M0 80l40-19 13 1 39-29 15 6 24 17 17-5 16-18 9-5 12-16 21 22 10 3 18 19 18-3 68 32M0 96l47-24 16 5 22-13 24 10 23-18 44 24 27-17 29 3 44 21 44-5" />
      <path d="M65 53l12-5 1 5 14-20-4 14 6-4 4 13 2-12 14 4M155 44l15-7 15-25-7 25 9 6 5-11 15 16 4-6 10 15M181 34l8 11 1 10 12 8M178 43l-14 14-3 9-8 2m-79-8 10-8-1 7-5 5m43 0 16-3 8 5m34-20-6 5m-9 1-13 8" />
      <path
        d="M0 105q29-15 60-13t58-1q18-9 62-7t61 9q38 10 79-2M0 110q35-18 78-5t96-6q42-17 93 4t53 12M0 120q61-24 119-6t115 1q30-12 86 6M0 138q48-16 75-9t89-5q46-12 103 4t53 8M0 159q30-25 85-17t78-1q44-15 100-1t57 9M0 172q27-22 69-19t81 1q70-16 94-8t76 26M0 186q19-20 99-15t88-13q51-10 133 24"
        opacity=".55"
      />
      <path d="M100 97h27m3 0h17m21-6h32m-6 16h21m-88 0h35m5 0h7m6 4h21M60 116h32m-5 5h19m96 3h19m-12 4h12m-55-10h18" />
      <path d="M110 15q5-3 10 2 3-8 11-7m-10 16q5-2 9 2 3-6 8-6" />
      {[
        [4, 48, 1.7],
        [18, 67, 1.43],
        [34, 44, 1.99],
        [50, 81, 1.23],
        [61, 71, 1.46],
        [73, 93, 1.1],
        [85, 110, 0.75],
        [99, 118, 0.67],
        [112, 126, 0.5],
        [247, 98, 0.82],
        [260, 84, 1.2],
        [274, 67, 1.54],
        [288, 85, 1.12],
        [302, 54, 1.89],
        [318, 65, 1.5],
      ].map(([x, y, s]) => (
        <use
          key={x}
          href="#fir"
          transform={`translate(${x} ${y}) scale(${s * 0.58} ${s})`}
        />
      ))}
    </svg>
  )
}

function Notebook() {
  return (
    <div className="still-life" aria-hidden="true">
      <div className="journal">
        <div className="pages-edge" />
        <div className="ribbon" />
        <div className="book-tabs">
          {['#bcbd8b', '#717744', '#717744', '#bcbd8b'].map((c) => (
            <i key={c} style={{ backgroundColor: c }} />
          ))}
        </div>
        <div className="cover">
          <div className="seam" />
          <div className="cover-title">
            <svg
              viewBox="0 0 122 65"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            >
              {Array.from({ length: 17 }, (_, i) => (
                <path
                  key={i}
                  d={i % 2 ? 'M61 28V17' : 'M61 28V7'}
                  transform={`rotate(${11.25 * (i - 8)} 61 51)`}
                />
              ))}
              <path d="M44 51a17 17 0 0 1 34 0M23 51h76M34 57h54M50 63h22" />
            </svg>
            <span>
              Yougently
              <br />
              Your daily planner
            </span>
            <div className="edition">2027</div>
          </div>
          <Landscape />
          <div className="elastic" />
        </div>
      </div>
      <div className="pencil">
        <div />
      </div>
    </div>
  )
}
export default function Profile({ initial, finish, back, preference }) {
  const [index, setIndex] = useState(0)
  const [values, choose] = useState([
    initial?.areas || [],
    preference || (initial ? 'adaptive' : ''),
    initial?.help || '',
  ])
  const [title, accent, desc, items] = pages[index]
  const selected = (v) =>
    index === 0 ? values[0].includes(v) : values[index] === v
  function change(v) {
    const copy = values.slice()
    copy[index] =
      index === 0
        ? selected(v)
          ? values[0].filter((x) => x !== v)
          : [...values[0], v]
        : v
    choose(copy)
  }
  function next() {
    if (index < 2) setIndex(index + 1)
    else
      finish(
        { areas: values[0], help: values[2] },
        values[1] === 'adaptive' ? '' : values[1],
      )
  }
  return (
    <div className="welcome">
      <div className="welcome-header between">
        <div className="brand row">
          <img src="/brand.svg" alt="" />
          Yougently
        </div>
        <button
          onClick={
            initial
              ? back
              : () => finish({ areas: [], help: 'stuck' }, preference || '')
          }
        >
          {initial ? 'Cancel' : 'Skip setup'}
        </button>
      </div>
      <main className="setup">
        <Notebook />
        <section className="questions" key={index}>
          <div className="setup-progress row">
            <span>Step {index + 1} of 3</span>
            {pages.map((_, i) => (
              <i key={i} className={i <= index ? 'filled' : ''} />
            ))}
          </div>
          <h1 aria-live="polite">
            {title}
            <br />
            <em>{accent}</em>
          </h1>
          <p>{desc}</p>
          <div className={index ? 'answers' : 'answers grid'}>
            {items.map(([label, desc, Icon, value = label]) => (
              <button
                key={label}
                aria-label={label}
                aria-pressed={selected(value)}
                onClick={() => change(value)}
              >
                <span className="token">
                  {index ? (
                    <Icon />
                  ) : (
                    <svg
                      viewBox="0 0 40 40"
                      width={24}
                      height={24}
                      stroke="currentColor"
                      fill="none"
                      strokeWidth="2.3"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    >
                      <path d={Icon} />
                    </svg>
                  )}
                </span>
                <span>
                  {label}
                  {index > 0 && <small>{desc}</small>}
                </span>
                <span className="chosen">{selected(value) && <Check />}</span>
              </button>
            ))}
          </div>
          <div className="setup-actions row">
            {index > 0 && (
              <button onClick={() => setIndex(index - 1)}>
                <ArrowLeft />
                Back
              </button>
            )}
            <button
              className="primary"
              disabled={!values[index].length}
              onClick={next}
            >
              {index < 2
                ? 'Continue'
                : initial
                  ? 'Save profile'
                  : 'Open planner'}
              <ArrowRight />
            </button>
          </div>
        </section>
      </main>
    </div>
  )
}
