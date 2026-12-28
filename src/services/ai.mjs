import { requestJSON } from './apiClient.mjs'
import { localPlan, tiny } from '../lib/planner.mjs'

export function aiMessage(code) {
  switch (code) {
    case 'output-truncated':
      return 'The AI response hit its length limit before the plan was complete.'
    case 'provider-timeout':
    case 'timeout':
      return 'The planning request timed out.'
    case 'provider-network':
      return 'The planner couldn’t connect to OpenAI.'
    case 'provider-rejected':
      return 'OpenAI rejected the planning request.'
    case 'provider-error':
      return 'OpenAI is temporarily unavailable.'
    case 'network':
      return 'The planner server couldn’t be reached.'
    case 'session-count':
      return 'AI returned a different number of sessions than requested.'
    case 'empty-response':
      return 'OpenAI returned an empty plan.'
    case 'invalid-plan':
    case 'invalid-response':
      return 'The response didn’t contain usable steps.'
    case 'refused':
      return 'AI declined this request.'
    case 'cross-site':
      return 'Open the planner directly and try again.'
    case 'invalid-input':
      return 'Check the goal and session count.'
    case 'insufficient-quota':
      return 'OpenAI quota exhausted. Check API billing and credits.'
    case 'provider-limit':
      return 'OpenAI is rate limiting requests. Try again later.'
    case 'limit':
      return 'Planner request limit reached. Try again later.'
    case 'invalid-key':
      return 'OpenAI rejected the API key.'
    case 'unavailable':
      return 'This server has no AI key.'
    case 'model-unavailable':
      return 'The selected AI model is unavailable.'
    default:
      return 'AI couldn’t generate a plan. Try again later.'
  }
}

export function requestPlan(text, small, sessions, fitness) {
  return requestJSON(
    fitness ? 'workout' : sessions ? 'sessions' : 'plan',
    '/api/plan',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, small, sessions, fitness }),
    },
    (plan) =>
      typeof plan?.title === 'string' &&
      plan.title.trim() &&
      Array.isArray(plan.steps) &&
      plan.steps.length > 0 &&
      plan.steps.length <= 4 &&
      (!sessions || plan.steps.length === sessions) &&
      (!fitness || plan.steps.length === fitness.length) &&
      plan.steps.every(
        (s) =>
          Array.isArray(s) &&
          typeof s[0] === 'string' &&
          Number.isInteger(s[1]) &&
          typeof s[2] === 'string',
      ) &&
      Number.isSafeInteger(plan.tokens),
  )
}

// Match only the original auto-generated rows. Never send stored goals on load.
export function upgradePractice(goal) {
  if (goal.week || goal.ai || goal.demo || !goal.steps?.length) return goal
  const language = [
    'Choose a situation you want to practice',
    'Find three useful phrases',
    'Say each phrase aloud',
    'Try recalling them tomorrow',
  ]
  const starter = [
    'Start with five minutes on “' + goal.title.slice(0, 55) + '”',
    'Identify one thing left to do',
    'Finish that part and review your progress',
  ]
  const old = goal.steps[0][0] === language[0] ? language : starter
  if (
    goal.steps.length !== old.length ||
    !goal.steps.every(
      ([action, min, backup], i) =>
        action === old[i] &&
        (min === (i ? 10 : 5) || min === 5) &&
        backup === tiny(action),
    )
  )
    return goal
  const fresh = localPlan(goal.title)
  if ((!fresh.generic && !fresh.language) || fresh.steps.length !== old.length)
    return goal
  const done = goal.done || goal.steps.map((_, i) => i < goal.at)
  if (done.every(Boolean)) return goal
  const steps = goal.steps.map((s, i) =>
    done[i] || goal.adjustments?.[i] ? s : fresh.steps[i],
  )
  return { ...goal, steps, offerAI: true }
}

export function replaceable(goal) {
  if (!goal || goal.week || goal.demo) return []
  return goal.steps
    .flatMap((_, i) => (goal.done[i] || goal.adjustments?.[i] ? [] : [i]))
    .slice(0, 4)
}
