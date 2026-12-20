/* Legacy Final Cut Pro 7 XML, single CFR source with zero starting timecode. */
function xmeml(plan, {name,width,height,channels}) {
  if (!plan.shots.length) throw Error('Select at least one line.')
  if (!name || !name.trim() || /[\\/:*?"<>|\x00-\x1f]/.test(name) || !/\.[a-z0-9]{2,6}$/i.test(name))
    throw Error('Enter a media filename with extension, without a folder path.')
  if (![width,height].every(n=>Number.isInteger(n) && n >= 16 && n <= 16384) || ![0,1,2].includes(channels))
    throw Error('Check source dimensions and channels.')
  const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const fileName = escape(name)
  const rate = '<rate><timebase>' + plan.rate.base + '</timebase><ntsc>' + (plan.rate.ntsc ? 'TRUE':'FALSE') + '</ntsc></rate>'
  const timecode = '<timecode>' + rate + '<string>00:00:00:00</string><frame>0</frame><displayformat>NDF</displayformat></timecode>'
  const video = '<samplecharacteristics>' + rate + '<width>' + width + '</width><height>' + height +
    '</height><anamorphic>FALSE</anamorphic><pixelaspectratio>square</pixelaspectratio><fielddominance>none</fielddominance></samplecharacteristics>'
  const audio = '<samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics>'
  const file = '<file id="source-1"><name>' + fileName + '</name><pathurl>file://localhost/' +
    encodeURIComponent(name) + '</pathurl>' + rate + '<duration>' + plan.sourceLength + '</duration>' +
    timecode + '<media><video>' + video + '</video>' + (channels ? '<audio>' + audio +
    '<channelcount>' + channels + '</channelcount></audio>' : '') + '</media></file>'
  const tracks = Array.from({length:channels+1},(_,index)=>({
    index:index || 1, type:index ? 'audio':'video', key:index ? 'a' + index : 'v1'
  }))
  const link = (t, i) => '<link><linkclipref>' + t.key + '-' + i + '</linkclipref><mediatype>' + t.type +
    '</mediatype><trackindex>' + t.index + '</trackindex><clipindex>' + i + '</clipindex>' +
    (channels === 2 && t.type === 'audio' ? '<groupindex>1</groupindex>' : '') + '</link>'
  function track(t) {
    const clips = plan.shots.map((s,idx) => {
      const i = idx + 1
      return '<clipitem id="' + t.key + '-' + i + '"><name>' + fileName + '</name><enabled>TRUE</enabled><duration>' +
        plan.sourceLength + '</duration>' + rate + '<start>' + s.recIn + '</start><end>' + s.recOut +
        '</end><in>' + s.srcIn + '</in><out>' + s.srcOut + '</out>' +
        (idx === 0 && t.type === 'video' ? file : '<file id="source-1"/>') +
        '<sourcetrack><mediatype>' + t.type + '</mediatype><trackindex>' + t.index +
        '</trackindex></sourcetrack>' + tracks.map(other => link(other,i)).join('') + '</clipitem>'
    })
    return '<track>\n' + clips.join('\n') + '\n<enabled>TRUE</enabled><locked>FALSE</locked></track>'
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="4">\n' +
    '<sequence id="selects-1"><name>Nitte Selects - ' + fileName + '</name><duration>' + plan.length +
    '</duration>' + rate + timecode + '\n<media><video><format>' + video + '</format>' + track(tracks[0]) +
    '</video>\n' + (channels ? '<audio><numOutputChannels>' + channels +
    '</numOutputChannels><format>' + audio + '</format>' + tracks.slice(1).map(track).join('\n') + '</audio>' : '') +
    '</media></sequence></xmeml>\n'
}
if (typeof module !== 'undefined') module.exports = xmeml
