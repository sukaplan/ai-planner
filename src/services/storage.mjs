import { localPlan, jobApplication } from '../lib/planner.mjs'
import { upgradePractice } from './ai.mjs'
import { today } from '../lib/dates.mjs'

export const storage = 'goodenough-v1'
const blank = () => ({
  last: today(),
  stats: { regular: 0, small: 0, restarts: 0 },
  goals: [],
  events: [],
})
export const startData = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(storage))
    if (!saved) return blank()
    // Retire the old sample data without changing a user's own plans.
    if (!saved.profile) {
      const templateTitles = ['Daily sketching', 'Read more']
      saved.goals = saved.goals.filter(
        (a) => !a.demo || a.at || !templateTitles.includes(a.title),
      )
      // Upgrade only untouched generic CV steps on unstarted job applications.
      const oldCV = JSON.stringify(localPlan('Update my CV').steps)
      for (const a of saved.goals) {
        if (
          !a.at &&
          !a.demo &&
          jobApplication.test(a.title) &&
          JSON.stringify(a.steps) === oldCV
        )
          a.steps = localPlan(a.title).steps
      }
      saved.events = saved.events.filter((e) => !e.demo)
    }
    saved.goals = saved.goals.map(upgradePractice)
    return saved
  } catch {
    return blank()
  }
}
