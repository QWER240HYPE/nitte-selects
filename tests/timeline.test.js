const test = require('node:test')
const assert = require('node:assert/strict')
const tt = require('../src/timed-text')
const tl = require('../src/timeline')
const xml = require('../src/xmeml')
const source = tt.parse(require('node:fs').readFileSync('examples/interview.srt','utf8'))
const opts = {fps:'25',pad:120,gap:450,duration:56000}
const media = {name:'Tea & Film 01.mov',width:1920,height:1080,channels:2}
const order = [4,5,1,2,3,6,7,8,9,10]
test('The 25 fps example is a continuous 40.04 second sequence', () => {
  const plan = tl.make(source,order,opts)
  assert.equal(plan.length,1001)
  assert.equal(plan.duration,40040)
  assert.equal(plan.shots.length,7)
  assert.equal(plan.subtitles[0].text,source[4].text)
  assert.deepEqual(tt.parse(tt.write(plan.subtitles)),plan.subtitles)
})
for (const fps of tl.rates) test(fps + ' fps stays aligned after cuts and reordering', () => {
  const plan = tl.make(source,order,{...opts,fps})
  let cursor = 0, line = 0
  for (const s of plan.shots) {
    assert.equal(s.recIn,cursor)
    assert.equal(s.srcOut - s.srcIn,s.recOut - s.recIn)
    assert.ok(s.srcIn>=0 && s.srcOut <= plan.sourceLength)
    for (let i = s.from; i <= s.to; i++) {
      const cue = plan.subtitles[line++]
      for (const key of ['start','end']) {
        assert.equal(plan.rate.frame(cue[key]) - s.recIn,plan.rate.frame(source[i][key]) - s.srcIn)
      }
    }
    cursor = s.recOut
  }
  assert.equal(line,order.length)
  assert.equal(plan.length,cursor)
})
test('Fractional frame rates use their exact ratio over long recordings', () => {
  assert.equal(tl.rate('29.97').ms(30000),1001000)
  assert.equal(tl.rate('23.976').ms(24000),1001000)
  assert.equal(tl.rate('59.94').ms(60000),1001000)
})
test('Handles share silence and clamp to the source', () => {
  const cues = [{start:0,end:2000,text:'A'},{start:2400,end:4200,text:'B'}]
  const plan = tl.make(cues,[0,1],{...opts,gap:0,pad:1000,duration:4200})
  assert.deepEqual(plan.shots.map(s=>[s.srcIn,s.srcOut]),[[0,55],[55,105]])
})
test('Overlap, bad picks, impossible duration and sub-frame cues stop export', () => {
  assert.throws(()=>tl.make(source,[1,1],opts))
  assert.throws(()=>tl.make(source,[20],opts))
  assert.throws(()=>tl.make(source,[0],{...opts,duration:5000}))
  assert.throws(()=>tl.make([{start:0,end:1,text:'A'}],[0],opts))
  assert.throws(()=>tl.make([source[0],source[0]],[0,1],opts))
})
test('XML escapes filenames, excludes private paths, and references one source', () => {
  const plan = tl.make(source,[5,0],{...opts,fps:'29.97'})
  const out = xml(plan,media)
  assert.match(out,/Tea &amp; Film 01.mov/)
  assert.match(out,/Tea%20%26%20Film%2001.mov/)
  assert.match(out,/<timebase>30<\/timebase><ntsc>TRUE/)
  assert.equal(out.match(/<pathurl>/g).length,1)
  assert.equal(out.match(/<clipitem /g).length,6)
  assert.equal(out.match(/<linkclipref>/g).length,18)
  assert.doesNotMatch(xml(plan,{...media,channels:0}),/<audio>/)
  assert.throws(()=>xml(plan,{...media,name:'D:/work/project.mov'}))
})
test('CSV quotes commas and formula-like text', () => {
  const plan = tl.make([{start:0,end:1200,text:'=1+1, "two"'}],[0],opts)
  assert.ok(tl.csv(plan,'@clip.mov').includes("\u0027=1+1, \"\"two\"\""))
  assert.ok(tl.csv(plan,'@clip.mov').includes("'@clip.mov"))
})
