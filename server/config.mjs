// Credentials are read only by Node, never imported by Vite.
export function readConfig(env = process.env) {
  const port = Number(env.PORT || 3000)
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('Invalid PORT')
  return {
    apiKey: env.OPENAI_API_KEY?.trim() || '',
    model: env.PLANNER_MODEL?.trim() || 'gpt-6-luna',
    port,
  }
}
