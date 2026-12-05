import { spawn } from 'node:child_process'
import { mkdtemp, readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'

const temp = await mkdtemp('/tmp/agentteam-browser-')
const origin = 'http://127.0.0.1:18755'
const app = spawn('.venv/bin/uvicorn', ['agentteam.api:app', '--host', '127.0.0.1', '--port', '18755'], {
  env: { ...process.env, AGENTTEAM_DATA: temp + '/data' },
  stdio: ['ignore', 'ignore', 'inherit'],
})
const chrome = spawn('google-chrome', [
  '--headless', ...(process.env.AGENTTEAM_CHROME_NO_SANDBOX ? ['--no-sandbox'] : []),
  '--disable-dev-shm-usage', '--disable-background-networking',
  '--remote-debugging-port=0', '--user-data-dir=' + temp + '/browser', '--window-size=1440,1050', 'about:blank',
], { stdio: 'ignore' })
let socket
async function until(action, label) {
  for (let attempt = 0; attempt < 100; attempt++) {
    try { const result = await action(); if (result) return result } catch {}
    await sleep(100)
  }
  throw new Error('Timed out waiting for ' + label)
}
try {
  await until(async () => (await fetch(origin + '/api/v1/health')).ok, 'application')
  const port = await until(async () => (await readFile(temp + '/browser/DevToolsActivePort', 'utf8')).split('\n')[0], 'Chrome')
  const [target] = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()
  socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject })
  let id = 0
  const pending = new Map()
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data)
    if (pending.has(message.id)) {
      const [resolve, reject] = pending.get(message.id)
      pending.delete(message.id)
      if (message.error) reject(new Error(message.error.message)); else resolve(message.result)
    }
  }
  function call(method, params = {}) {
    return new Promise((resolve, reject) => {
      const key = ++id
      pending.set(key, [resolve, reject])
      socket.send(JSON.stringify({ id: key, method, params }))
    })
  }
  async function evaluate(expression) {
    const result = await call('Runtime.evaluate', { expression, returnByValue: true })
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description)
    return result.result.value
  }
  async function click(label) {
    await until(() => evaluate(`(() => {const el=[...document.querySelectorAll('button')].find(e=>e.textContent.trim()===${JSON.stringify(label)}&&!e.disabled); if (!el) return false; el.click(); return true})()`), label)
  }
  async function screenshot(name) {
    if (!process.env.AGENTTEAM_CAPTURE_SCREENSHOTS) return
    await mkdir('docs/screenshots', { recursive: true })
    const shot = await call('Page.captureScreenshot', { format: 'png' })
    await writeFile('docs/screenshots/' + name + '.png', Buffer.from(shot.data, 'base64'))
  }
  await call('Page.navigate', { url: origin })
  await until(() => evaluate("document.querySelector('h1')?.textContent === 'Welcome to AgentTeam'"), 'dashboard')
  await until(() => evaluate("document.body.innerText.includes('The ideas behind AgentTeam')"), 'dashboard introduction')
  await screenshot('dashboard')
  await click('Read the app guide')
  await until(() => evaluate("document.querySelector('h1')?.textContent === 'App guide'"), 'app guide')
  await screenshot('app-guide')
  await click('Open the example')
  await until(() => evaluate("document.querySelector('textarea')?.value.includes('quarterly sales')"), 'prefilled example')
  await until(() => evaluate("[...document.querySelectorAll('button')].some(button => button.textContent === 'parallel' && button.getAttribute('aria-pressed') === 'true')"), 'parallel example mode')
  await screenshot('workspace')
  await click('Start execution')
  await until(() => evaluate("document.body.innerText.includes('Approve the final report')"), 'final approval')
  await click('approve')
  await until(() => evaluate("document.querySelector('.metadata .status')?.innerText.toLowerCase() === 'completed'"), 'completed run')
  await click('Artifacts')
  await until(() => evaluate("document.querySelector('.artifact')?.textContent.includes('4500')"), 'CSV report')
  const mdPath = await evaluate("[...document.querySelectorAll('a')].find(a=>a.innerText==='Markdown')?.href")
  if (!(await (await fetch(mdPath)).text()).includes('4500')) throw new Error('Missing exported result')
  await screenshot('execution')
  await click('Execution history')
  await until(() => evaluate("document.body.innerText.includes('quarterly sales')"), 'execution history')
  console.log('Chrome smoke passed: dashboard, app guide, launch, live graph, approval, report, export, and history.')
} finally {
  socket?.close()
  const exited = [chrome, app].map(process => process.exitCode === null
    ? new Promise(resolve => { process.once('exit', resolve); process.kill() })
    : Promise.resolve())
  await Promise.all(exited)
  await rm(temp, { recursive: true, force: true })
}
