import { readConfig } from '../server/config.mjs'

export async function checkAI({ apiKey, model }, request = fetch) {
  if (!apiKey)
    throw Error('Missing OPENAI_API_KEY. Configure it in Actions secrets.')
  let result
  try {
    result = await request(
      'https://api.openai.com/v1/models/' + encodeURIComponent(model),
      {
        headers: { Authorization: 'Bearer ' + apiKey },
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
      },
    )
  } catch {
    throw Error('OpenAI network check failed.')
  }
  if (result.status === 401) throw Error('OpenAI rejected the key.')
  if (result.status === 403)
    throw Error('Model lookup denied. Check key permissions.')
  if (result.status === 404)
    throw Error('Model unavailable. Check PLANNER_MODEL and project access.')
  if (!result.ok)
    throw Error('OpenAI model check failed (HTTP ' + result.status + ').')
  const data = await result.json().catch(() => null)
  if (data?.id !== model) throw Error('Unexpected model lookup response.')
}

if (import.meta.main) {
  try {
    await checkAI(readConfig())
    console.log('OpenAI model lookup passed. No plan was generated.')
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
