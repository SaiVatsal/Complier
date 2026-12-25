import './app.css'
import {boundedJSON} from '../engine/json.mjs'
import {createEditor} from './editor.mjs'
import {examples,generate,languages} from '../engine/generate.mjs'
import {createIcons,History,Settings,Sparkles,ChevronDown,Cpu,WandSparkles,Copy,Maximize,Minimize,
  Play,Square,Terminal,TextCursorInput,Trash2,ShieldCheck,X,ArrowUpRight,Hash,ListOrdered,
  ChartNoAxesColumnIncreasing,Braces,Calculator,MessageSquare,Check,Clock3,CircleCheck,CircleAlert} from 'lucide'

const icons = {History,Settings,Sparkles,ChevronDown,Cpu,WandSparkles,Copy,Maximize,Minimize,
  Play,Square,Terminal,TextCursorInput,Trash2,ShieldCheck,X,ArrowUpRight,Hash,ListOrdered,
  ChartNoAxesColumnIncreasing,Braces,Calculator,MessageSquare,Check,Clock3,CircleCheck,CircleAlert}
const paint = () => createIcons({icons,nameAttr:'data-icon',attrs:{'aria-hidden':'true'}})
const $ = id => document.getElementById(id)
const text = (tag,content) => Object.assign(document.createElement(tag), {textContent:content})
const icon = name => {
  const el = document.createElement('i')
  el.dataset.icon = name
  return el
}
const sampleIcons = ['ChartNoAxesColumnIncreasing','Hash','Braces','ListOrdered','Calculator','MessageSquare']
const badge = {javascript:'JS',typescript:'TS',python:'PY',lua:'L'}
const browser = ['http:','https:'].includes(location.protocol) && location.hostname !== 'appassets.androidplatform.net'
const defaultServer = browser ? location.origin : location.protocol === 'complierz:' ? 'http://127.0.0.1:8787' : ''
let timer
function toast(message) {
  clearTimeout(timer)
  $('toast').textContent = message
  $('toast').hidden = false
  timer = setTimeout(()=> $('toast').hidden = true,2600)
}
function read(key,initial) {
  try { return JSON.parse(localStorage.getItem(key)) ?? initial }
  catch { return initial }
}
function save(key,value) {
  try { localStorage.setItem(key,JSON.stringify(value)) }
  catch { toast('Device storage unavailable. Changes only last for this session.') }
}
let config = read('settings',{server:defaultServer,size:'15'})
let accessToken = ''
let runs = read('runs',[])
let lang = 'javascript'
let current, generating
let revision = 0
const drafts = {}
const prompt = $('prompt')
const initial = generate(lang,examples[0][1])
const editor = createEditor($('editor'),initial,lang, (state,changed) => {
  const pos = state.selection.main.head
  const line = state.doc.lineAt(pos)
  $('cursor').textContent = 'Ln ' + line.number + ', Col ' + (pos-line.from+1)
  if (changed) {
    revision++
    if (!current) resetOutput()
  }
})
$('cursor').textContent = 'Ln 1, Col 1'
document.body.style.setProperty('--size', config.size + 'px')
for (const [value,item] of Object.entries(languages))
  $('language').add(new Option(item.name,value))

function screen(name) {
  document.body.dataset.screen = name
  for (const btn of document.querySelectorAll('[data-view]'))
    btn.setAttribute('aria-pressed',String(btn.dataset.view === name))
  editor.measure()
}
for (const btn of document.querySelectorAll('[data-view]')) btn.onclick = () => screen(btn.dataset.view)
function updateLang() {
  $('language').value = lang
  $('filename').textContent = 'main.' + languages[lang].ext
  $('runtime').textContent = languages[lang].runtime
  document.body.dataset.lang = lang
  for(const el of document.querySelectorAll('.badge')) el.textContent = badge[lang]
}
function loadCode(language, code) {
  if (lang !== language) drafts[lang] = editor.value
  lang = language
  updateLang()
  editor.set(code,lang)
  resetOutput()
}
$('language').onchange = () => {
  const language = $('language').value
  loadCode(language,drafts[language] ?? generate(language,examples[0][1]))
}
function updateCount() {
  $('count').textContent = prompt.value.length + ' / 2000'
  $('message').hidden = true
}
prompt.oninput = updateCount
prompt.value = examples[0][1]
examples.forEach(([title,value], i) => {
  const btn = document.createElement('button')
  btn.append(icon(sampleIcons[i]),text('span',title),icon('ArrowUpRight'))
  btn.onclick = () => {
    prompt.value = value
    updateCount()
    prompt.focus()
  }
  $('examples').append(btn)
})

function showError(message) {
  $('message').textContent = message
  $('message').hidden = false
}
function updateControls() {
  $('language').disabled = Boolean(generating || current)
  $('generate').disabled = Boolean(current)
  $('run').disabled = Boolean(generating)
  $('stop').hidden = !current
  $('clear').disabled = Boolean(current) || !$('stdin').hidden
  $('generate').querySelector('span').textContent = generating ? 'Cancel generation' : 'Generate code'
  $('run').replaceChildren(icon(current ? 'Square' : 'Play'),text('span',current ? 'Stop' : 'Run'))
  if (!current) $('run').append(text('kbd','Ctrl ↵'))
  $('run').classList.toggle('busy',Boolean(current))
  paint()
}
async function askAI(language, request, signal) {
  if (!config.server) throw new Error('Add a Complierz server URL in Settings.')
  const headers = {'Content-Type':'application/json'}
  if (!safeOrigin(config.server)) throw new Error('Set a trusted HTTPS origin in Settings.')
  if (accessToken) headers.Authorization = 'Bearer ' + accessToken
  const res = await fetch(config.server + '/api/generate',{
    method:'POST',headers,signal,redirect:'error',credentials:'omit',
    body:JSON.stringify({language,prompt:request,engine:'ai'})
  })
  const data = await boundedJSON(res)
  if (!res.ok) throw new Error(data.error || 'The AI server rejected the prompt.')
  if (typeof data.code !== 'string' || !data.code.trim() || data.code.length > 16384)
    throw new Error('No usable code received.')
  return data.code
}
$('generate').onclick = async () => {
  if (generating) return generating.abort()
  if (current) return
  const request = prompt.value.trim()
  if (!request) return showError('Describe your program first.')
  const before = revision
  const engine = $('engine').value
  $('message').hidden = true
  generating = new AbortController()
  updateControls()
  const timeout = setTimeout(()=> generating?.abort('timeout'),95000)
  try {
    const code = engine === 'offline' ? generate(lang, request) : await askAI(lang,request,generating.signal)
    if (before !== revision || request !== prompt.value.trim() || engine !== $('engine').value)
      return showError('The request or code changed. Generate again to replace your edits.')
    loadCode(lang,code)
    screen('edit')
    tab(false)
  } catch (err) {
    if (generating.signal.reason === 'timeout') showError('AI request timed out.')
    else if (!generating.signal.aborted)
      showError(err instanceof TypeError ? 'Cannot reach the AI server. Check Settings.' : err.message)
  } finally {
    clearTimeout(timeout)
    generating = null
    updateControls()
  }
}
function tab(input) {
  $('inputTab').setAttribute('aria-pressed',String(input))
  $('outputTab').setAttribute('aria-pressed',String(!input))
  $('output').hidden = input
  $('stdin').hidden = !input
  $('clear').disabled = input || Boolean(current)
}
$('inputTab').onclick = ()=>tab(true)
$('outputTab').onclick = ()=>tab(false)
function resetOutput() {
  $('stdout').textContent = ''
  $('stderr').textContent = ''
  $('timing').replaceChildren()
  $('result').className = ''
  $('result').textContent = 'Run your code to see output here.'
}
$('clear').onclick = resetOutput
$('stdin').oninput = () => {if (!current) resetOutput()}
$('stop').onclick = () => current?.cancel()
function record(job) {
  runs = [job,...runs.filter(r => r.code !== job.code || r.language !== job.language || r.stdin !== job.stdin)].slice(0,20)
  save('runs',runs)
}
function run(sample = false) {
  if (generating) return
  if (current) return current.cancel()
  const job = {language:lang, code:editor.value, stdin:$('stdin').value, prompt:prompt.value, time:Date.now()}
  if (!sample) {
    if (document.body.classList.contains('wide')) $('expand').click()
    screen('result')
  }
  tab(false)
  resetOutput()
  if (!job.code.trim() || job.code.length > 16384 || job.code.includes('\0')) {
    $('result').textContent = 'Enter between 1 and 16,384 characters of source code without null bytes.'
    return
  }
  const version = revision
  const start = performance.now()
  const worker = new Worker('worker.js')
  $('result').textContent = 'Running…'
  const controller = new AbortController()
  let timeout = setTimeout(() => fail('Runtime download timed out.'), 30000)
  const fail = stderr => finish({ok:false,stdout:'',stderr})
  function finish({ok,stdout,stderr}) {
    if (current?.worker !== worker) return
    clearTimeout(timeout)
    controller.abort()
    worker.terminate()
    current = null
    if (!sample) record(job)
    $('stdout').textContent = stdout
    $('stderr').textContent = stderr
    $('timing').replaceChildren(icon('Clock3'),text('span',Math.round(performance.now()-start) + ' ms'))
    $('result').className = ok ? 'success' : 'failure'
    $('result').replaceChildren(icon(ok ? 'CircleCheck' : 'CircleAlert'),
      text('span',version !== revision || job.stdin !== $('stdin').value ? 'Code or input changed since this run' : ok ? 'Execution successful' : 'Execution stopped'))
    updateControls()
  }
  current = {worker,cancel:()=>fail('Cancelled.')}
  worker.onmessage = e => finish(e.data)
  worker.onerror = () => fail('Worker unavailable. Reload to try again.')
  updateControls()
  // WebView does not route worker subrequests through our local asset handler.
  async function sendJob() {
    const {language,code,stdin} = job
    let runtime
    if (language === 'python' || language === 'lua') {
      const res = await fetch(language + '.wasm',{signal:controller.signal})
      if (!res.ok) throw new Error()
      runtime = await res.arrayBuffer()
    }
    if (controller.signal.aborted) return
    clearTimeout(timeout)
    timeout = setTimeout(() => fail('Time limit exceeded.'), 6000)
    worker.postMessage({language, code, stdin, runtime}, runtime ? [runtime] : [])
  }
  sendJob().catch(() => fail('Could not load the language runtime.'))
}
$('run').onclick = () => run()
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(editor.value) }
  catch {
    const area = document.createElement('textarea')
    area.value = editor.value
    document.body.append(area)
    area.select()
    const success = document.execCommand('copy')
    area.remove()
    if (!success) return toast('Select the code and copy it manually.')
  }
  toast('Code copied')
}
$('expand').onclick = () => {
  const wide = document.body.classList.toggle('wide')
  $('expand').replaceChildren(icon(wide ? 'Minimize' : 'Maximize'))
  $('expand').title = wide ? 'Restore layout' : 'Expand editor'
  $('expand').setAttribute('aria-label',$('expand').title)
  paint()
  editor.measure()
}
for(const btn of document.querySelectorAll('.close')) btn.onclick = ()=>btn.closest('dialog').close()
$('settings').onclick = () => {
  $('size').value = config.size
  $('server').value = config.server
  $('token').value = accessToken
  $('configError').textContent = ''
  $('config').showModal()
}
function safeOrigin(value) {
  try {
    const url = new URL(value)
    return url.origin === value && (url.protocol === 'https:' ||
      (url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname)))
  } catch { return false }
}
$('server').oninput = () => { $('token').value = '' }
$('save').onclick = () => {
  const server = $('server').value.trim().replace(/\/$/,'')
  if (server && !safeOrigin(server)) {
    $('configError').textContent = 'Use an HTTPS origin without a path, or your local server.'
    return
  }
  accessToken = $('token').value.trim()
  config = {size:$('size').value,server}
  save('settings',config)
  document.body.style.setProperty('--size',config.size + 'px')
  editor.measure()
  $('config').close()
}
function showHistory() {
  $('runs').replaceChildren()
  if (!runs.length) $('runs').append(text('p','No saved runs yet.'))
  for(const job of runs) {
    const btn = document.createElement('button')
    btn.append(text('strong',job.prompt || job.code.slice(0,60)),text('small',languages[job.language].name + ' · ' + new Date(job.time).toLocaleString()))
    btn.disabled = Boolean(current || generating)
    btn.onclick = () => {
      prompt.value = job.prompt
      $('stdin').value = job.stdin
      updateCount()
      loadCode(job.language,job.code)
      screen('edit')
      $('archive').close()
    }
    $('runs').append(btn)
  }
  $('forget').hidden = !runs.length
  $('archive').showModal()
}
$('history').onclick = showHistory
$('forget').onclick = () => {runs = [];save('runs',runs);$('archive').close();toast('History cleared')}
document.addEventListener('keydown',e => {
  if (document.querySelector('dialog[open]')) return
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault()
    if (e.target === prompt) $('generate').click()
    else $('run').click()
  }
  if (e.key === 'Escape' && document.body.classList.contains('wide')) $('expand').click()
},true)
updateCount()
updateLang()
screen('generate')
paint()
// Only the built-in, immutable starter program runs on open.
run(true)
