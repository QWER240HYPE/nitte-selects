let cues = [], order = [], undoStack = [], plan = null, filename = '', sample = false
let playing = -1, frameRequest, visible = [], mediaDuration = 0
const defaults = {name:'', fps:'25', channels:'2', width:'1920', height:'1080', pad:'120', gap:'450', duration:'0', target:'45'}
const video = $('video')
Timeline.rates.forEach(rate => $('fps').append(element('option','',rate)))
function options() {
  return {fps:$('fps').value, pad:numeric('pad'), gap:numeric('gap'), duration:Math.round(numeric('duration') * 1000)}
}
function stop() {
  cancelAnimationFrame(frameRequest)
  playing = -1
  video.pause()
  $('play').textContent = 'Play cut ▶'
  $('ruler').querySelector('.playing')?.classList.remove('playing')
}
function preview(i) {
  stop()
  if (video.hidden) return message('Add the original video for playback. The cut can be exported without it.')
  if (!plan?.shots[i]) return
  playing = i
  const shot = plan.shots[i]
  $('ruler').children[i].classList.add('playing')
  $('play').textContent = 'Stop ■'
  seek(plan.rate.ms(shot.srcIn), true)
  function tick() {
    if (playing !== i) return
    if (!video.seeking && (video.ended || video.currentTime * 1000 >= plan.rate.ms(shot.srcOut))) {
      if (i + 1 < plan.shots.length) preview(i + 1)
      else stop()
    } else frameRequest = requestAnimationFrame(tick)
  }
  frameRequest = requestAnimationFrame(tick)
}
function locate(i) {
  stop()
  if (video.hidden) return message('Add a video to preview this line.')
  seek(cues[i].start)
}
function update(newOrder) {
  undoStack.push(order)
  if (undoStack.length > 80) undoStack.shift()
  order = newOrder
  render()
}
function toggle(i) {
  update(order.includes(i) ? order.filter(id => id !== i) : [...order, i])
}
function swap(i, j) {
  const copy = [...order]
  ;[copy[i],copy[j]] = [copy[j],copy[i]]
  update(copy)
}
function transcript() {
  const query = $('search').value.toLowerCase().trim()
  visible = []
  const picked = new Set(order)
  const list = $('transcript')
  const y = list.scrollTop
  list.replaceChildren()
  cues.forEach((cue,i)=>{
    if (query && !cue.text.toLowerCase().includes(query)) return
    visible.push(i)
    const kept = picked.has(i)
    const item = element('div','listitem' + (kept ? ' current':''))
    const detail = element('div')
    const info = element('div','line')
    info.append(button(clock(cue.start),'Go to source line ' + (i+1),()=>locate(i),'time'),
      element('small','mono',((cue.end-cue.start)/1000).toFixed(2)+'s'))
    const line = element('p','',cue.text)
    line.dir = 'auto'
    detail.append(info,line)
    item.append(button(kept?'✓':'+',(kept?'Remove':'Add')+' source line '+(i+1),()=>toggle(i),'toggle'),detail)
    list.append(item)
  })
  if (!visible.length) list.append(element('p','padded hint','No matching lines.'))
  $('all').disabled = !visible.some(i=>!picked.has(i))
  list.scrollTop = y
}
function story() {
  const list = $('cut')
  const y = list.scrollTop
  list.replaceChildren()
  order.forEach((index,i)=>{
    const cue = cues[index]
    const row = element('div','listitem')
    const detail = element('div')
    const info = element('div','line')
    info.append(element('span','tag',String(i+1).padStart(2,'0')),
      button(clock(cue.start),'Locate pick ' + (i+1),()=>locate(index),'time'))
    if (i === 0) info.append(element('small','','Opening'))
    else if (i === order.length-1) info.append(element('small','','Ending'))
    const line = element('p','',cue.text)
    line.dir = 'auto'
    detail.append(info,line)
    const tools = element('div','buttons')
    const up = button('↑','Move pick '+(i+1)+' up',()=>swap(i,i-1),'smallbtn')
    const down = button('↓','Move pick '+(i+1)+' down',()=>swap(i,i+1),'smallbtn')
    up.disabled = !i
    down.disabled = i === order.length-1
    tools.append(up,down,button('Remove','Remove pick '+(i+1),()=>toggle(index),'smallbtn'))
    row.append(detail,tools)
    list.append(row)
  })
  if (!order.length) list.append(element('p','padded hint','Pick an opening line from the transcript to start your cut.'))
  list.scrollTop = y
}
function render() {
  stop()
  plan = null
  $('fileTitle').textContent = filename
  $('undo').disabled = undoStack.length === 0
  $('clear').disabled = !order.length
  $('count').textContent = order.length
  transcript()
  story()
  $('ruler').replaceChildren()
  $('shots').textContent = $('time').textContent = '—'
  $('left').textContent = $('frames').textContent = ''
  $('bar').style.width = '0%'
  for (const id of ['xml','srt','csv','play','save']) $(id).disabled = true
  attempt(() => {
    const opts = options()
    if (mediaDuration && Math.abs(opts.duration - mediaDuration) > 1) throw Error('Use the loaded clip length of ' + mediaDuration/1000 + ' seconds.')
    plan = Timeline.make(cues, order, opts)
    $('shots').textContent = plan.shots.length
    $('time').textContent = (plan.duration/1000).toFixed(2) + 's'
    $('frames').textContent = plan.length + ' fr'
    const target = Number($('target').value)
    const room = target - plan.duration/1000
    $('left').textContent = Math.abs(room).toFixed(2) + (room < 0 ? 's over' : 's left')
    $('left').className = room < 0 ? 'warn' : ''
    $('bar').style.width = Math.min(100,plan.duration/(10*target)) + '%'
    $('bar').style.background = room < 0 ? 'var(--warn)' : 'var(--accent)'
    plan.shots.forEach((s,i) => {
      const segment = button(String(i+1).padStart(2,'0'), 'Play from shot ' + (i+1) + ' at ' + clock(plan.rate.ms(s.recIn)),()=>preview(i))
      segment.style.flex = (s.recOut-s.recIn) + ' 1 0'
      $('ruler').append(segment)
    })
    $('save').disabled = false
    for (const id of ['xml','srt','csv']) $(id).disabled = !order.length
    $('play').disabled = video.hidden || !order.length
    message((sample ? 'Sample interview · ':'') + (mediaDuration ? 'Set the source frame rate and audio channels before export.' :
      'Pick lines in story order. Add the original video for playback.'))
  })
}
function setProject(text, title, picks = [], settings = {}, demo = false, reset = true) {
  const parsed = parse(text)
  const values = {...defaults}
  for (const key of Object.keys(defaults)) {
    if (settings[key] === undefined) continue
    if (typeof settings[key] !== 'string' || settings[key].length > 255) throw Error('Invalid project settings.')
    values[key] = settings[key]
  }
  if (!['15','30','45','60','90'].includes(values.target) || !['0','1','2'].includes(values.channels) ||
      ![values.width,values.height].every(x => Number.isInteger(+x) && +x >= 16 && +x <= 16384))
    throw Error('Check the project settings.')
  Timeline.make(parsed,picks,{fps:values.fps,pad:+values.pad,gap:+values.gap,duration:Math.round(+values.duration*1000)})
  if (reset) {
    clearVideo()
    delete $('movieName').dataset.chosen
    $('media').hidden = true
    mediaDuration = 0
  } else {
    for (const id of ['name','width','height','duration','fps','channels']) values[id] = $(id).value
  }
  Object.entries(values).forEach(([key,value])=> {$(key).value=value})
  cues = parsed
  filename = title
  sample = demo
  order = picks
  undoStack = []
  $('search').value = ''
  $('transcript').scrollTop = $('cut').scrollTop = 0
  render()
}
$('search').oninput = () => { $('transcript').scrollTop = 0; transcript() }
$('undo').onclick = () => {order = undoStack.pop(); render()}
$('clear').onclick = () => update([])
$('all').onclick = () => update([...new Set([...order,...visible])])
$('play').onclick = () => playing < 0 ? preview(0) : stop()
for (const key of Object.keys(defaults)) $(key).onchange = render
$('save').onclick = () => attempt(() => {
  const settings = Object.fromEntries(Object.keys(defaults).map(k=>[k,$(k).value]))
  const data = JSON.stringify({version:1,filename,transcript:write(cues),order,settings},null,2)
  save(safeName(filename) + '-selects.json',data,'application/json')
})
$('srt').onclick = () => attempt(() => save(safeName(filename)+'-cut.srt',write(plan.subtitles)))
$('csv').onclick = () => attempt(() => save(safeName(filename)+'-cut.csv',Timeline.csv(plan,$('name').value),'text/csv'))
$('xml').onclick = () => attempt(() => {
  const data = xmeml(plan,{name:$('name').value.trim(), width:numeric('width'),height:numeric('height'),channels:numeric('channels')})
  save(safeName(filename)+'-cut.xml', data, 'application/xml')
  message('Relink the source in Premiere and check sync. Import the Cut SRT at sequence start.')
})
fileReader('project', raw => {
  const p = JSON.parse(raw)
  if (p.version !== 1 || typeof p.filename !== 'string' || typeof p.transcript !== 'string' ||
      !Array.isArray(p.order) || !p.settings) throw Error('Choose a saved Nitte Selects project.')
  setProject(p.transcript,p.filename,p.order,p.settings)
})
fileReader('file',(raw,title) => setProject(raw,title,[],{},false,!$('movieName').dataset.chosen))
videoInput(file => {
  stop()
  $('movieName').dataset.chosen = 'yes'
  $('name').value = file.name
  mediaDuration = 0
  $('duration').value = '0'
  $('media').hidden = true
  render()
}, v => {
  $('width').value = v.videoWidth
  $('height').value = v.videoHeight
  mediaDuration = Math.round(v.duration*1000)
  $('duration').value = mediaDuration/1000
  $('media').hidden = false
  render()
})
$('demo').onclick = () => setProject(DEMO,'interview.srt',[4,5,1,2,3,6,7,8,9,10],{name:'interview.mov',duration:'56'},true)
$('demo').click()
