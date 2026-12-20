/* All edit points use integer frames and exclusive out points. */
const Timeline = (() => {
  const rates = ['23.976','24','25','29.97','30','50','59.94','60']
  function rate(id) {
    if (!rates.includes(String(id))) throw Error('Choose a supported source frame rate.')
    const base = Math.round(Number(id)), ntsc = Number(id) !== base
    const numerator = base * (ntsc ? 1000 : 1), denominator = ntsc ? 1001 : 1
    return {
      base, ntsc,
      frame: ms => Math.round(ms * numerator / (denominator * 1000)),
      ms: frame => Math.round(frame * denominator * 1000 / numerator)
    }
  }
  function make(cues, order, options) {
    const {fps, pad, gap, duration} = options
    const r = rate(fps)
    if (![pad,gap,duration].every(n => Number.isInteger(n) && n >= 0) || pad > 2000 || gap > 10000 || duration > 360000000)
      throw Error('Check the handles, gap and source duration.')
    if (!Array.isArray(order) || new Set(order).size !== order.length ||
        !order.every(i => Number.isSafeInteger(i) && i >= 0 && i < cues.length)) throw Error('Invalid selection.')
    const last = cues.at(-1)?.end || 0
    const max = r.frame(duration || last)
    if (duration && r.frame(last) > max) throw Error('The transcript runs past the media. Check the duration and time origin.')
    const groups = []
    for (const i of order) {
      const cue = cues[i], prior = groups.at(-1)
      const a = r.frame(cue.start), b = r.frame(cue.end)
      if (a >= b) throw Error('Cue ' + (i+1) + ' is shorter than one frame. Check the transcript.')
      if (cues[i-1]?.end > cue.start || cues[i+1]?.start < cue.end)
        throw Error('Overlap at cue ' + (i+1) + '. Trim overlaps in the transcript first.')
      if (prior && prior.to + 1 === i && cue.start - cues[prior.to].end <= gap) prior.to = i
      else groups.push({from:i, to:i})
    }
    const subtitles = []
    let cursor = 0
    const handles = r.frame(pad)
    const shots = groups.map(({from, to}) => {
      const start = r.frame(cues[from].start), end = r.frame(cues[to].end)
      // Share the free space around a cue equally. Never replay adjacent dialogue.
      const left = from ? Math.round((r.frame(cues[from-1].end) + start) / 2) : 0
      const right = to + 1 < cues.length ? Math.round((r.frame(cues[to+1].start) + end) / 2) : max
      const srcIn = Math.max(start - handles, left, 0)
      const srcOut = Math.min(end + handles, right, max)
      const recIn = cursor
      for (let i=from; i<=to; i++) {
        const cue = cues[i]
        subtitles.push({
          start:r.ms(cursor + r.frame(cue.start) - srcIn),
          end:r.ms(cursor + r.frame(cue.end) - srcIn), text:cue.text
        })
      }
      cursor += srcOut - srcIn
      return {from, to, srcIn, srcOut, recIn, recOut:cursor}
    })
    if (r.ms(cursor) >= 360000000) throw Error('Shorten the sequence to under 100 hours.')
    return {shots, subtitles, length:cursor, sourceLength:max, rate:r, duration:r.ms(cursor)}
  }
  function csv(plan, name) {
    const cell = v => {
      let value = String(v)
      if (/^\s*[=+@-]/.test(value)) value = "'" + value
      return '"' + value.replaceAll('"', '""') + '"'
    }
    const rows = [['shot','media','source_in_frame','source_out_exclusive','timeline_in_frame','timeline_out_exclusive','source_in_seconds','timeline_in_seconds','text']]
    let idx = 0
    plan.shots.forEach((s,i) => {
      const text = plan.subtitles.slice(idx, idx + s.to - s.from + 1).map(c=>c.text.replace(/\s+/g, ' ')).join(' ')
      rows.push([i+1,name,s.srcIn,s.srcOut,s.recIn,s.recOut,plan.rate.ms(s.srcIn)/1000,plan.rate.ms(s.recIn)/1000,text])
      idx += s.to - s.from + 1
    })
    return '\uFEFF' + rows.map(r=>r.map(cell).join(',')).join('\r\n') + '\r\n'
  }
  return {rates,rate,make,csv}
})()
if (typeof module !== 'undefined') module.exports = Timeline
