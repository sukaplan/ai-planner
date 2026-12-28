import { readConfig } from '../server/config.mjs'
import { setTimeout as sleep } from 'node:timers/promises'

export async function deploy(env, request = fetch, wait = sleep) {
  const { apiKey, model } = readConfig(env)
  const {
    RENDER_SERVICE_ID: id,
    RENDER_API_KEY: token,
    GITHUB_SHA: commitId,
  } = env
  if (
    !apiKey ||
    !token ||
    !/^srv-[a-z0-9]+$/.test(id || '') ||
    !/^[a-f0-9]{40}$/.test(commitId || '')
  )
    throw Error('Check the production secrets, RENDER_SERVICE_ID and commit.')
  async function call(path, method = 'GET', payload) {
    const response = await request(
      'https://api.render.com/v1/services/' + id + path,
      {
        method,
        redirect: 'error',
        signal: AbortSignal.timeout(20000),
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
        },
        body: payload && JSON.stringify(payload),
      },
    ).catch(() => null)
    if (!response?.ok)
      throw Error(
        'Render request failed. Check service permissions and deployment status.',
      )
    return response
  }
  const service = await (await call('')).json()
  if (
    service.type !== 'web_service' ||
    service.branch !== 'main' ||
    service.repo?.replace(/\.git$/, '') !==
      'https://github.com/sukaplan/ai-planner'
  )
    throw Error(
      'Expected a Render web service linked to sukaplan/ai-planner main.',
    )
  await call('/env-vars/PLANNER_MODEL', 'PUT', { value: model })
  await call('/env-vars/OPENAI_API_KEY', 'PUT', { value: apiKey })
  const deployment = await (await call('/deploys', 'POST', { commitId })).json()
  if (!/^dep-[a-z0-9]+$/.test(deployment.id))
    throw Error('Deployment ID missing.')
  for (let i = 0; i < 70; i++) {
    await wait(10000)
    const state = await (await call('/deploys/' + deployment.id)).json()
    if (state.status === 'live') {
      const url = new URL(service.serviceDetails.url)
      if (url.protocol !== 'https:' || !url.hostname.endsWith('.onrender.com'))
        throw Error('Unexpected service URL.')
      const response = await request(url.origin + '/api/config', {
        redirect: 'error',
        signal: AbortSignal.timeout(20000),
      })
      if (!response.ok || (await response.json()).available !== true)
        throw Error('AI unavailable on deployed server.')
      return
    }
    if (/failed|canceled|deactivated/.test(state.status))
      throw Error('Render deployment failed.')
  }
  throw Error('Render deployment still unconfirmed.')
}
if (import.meta.main) {
  try {
    await deploy(process.env)
    console.log('Render deployment live. Planner reports AI available.')
  } catch {
    console.error(
      'Deployment not verified. Check your Render settings, service and deploy events. Changes may have been applied.',
    )
    process.exitCode = 1
  }
}
