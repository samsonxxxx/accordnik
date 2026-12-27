const check=(condition)=>{if(!condition) throw Error('Некорректная структура библиотеки')}
const str=v=>typeof v==='string'
export function validate({songs,groups}){
  check(Array.isArray(songs)&&Array.isArray(groups))
  const ids=new Set()
  for(const s of songs){
    check(Number.isSafeInteger(s.id)&&s.id>=0&&!ids.has(s.id))
    check(s.verified===undefined||typeof s.verified==='boolean')
    ids.add(s.id)
    check([s.title,s.artist,s.key,s.text].every(str)&&s.title.trim()&&s.text.trim())
    check(!/[\r\n]/.test(s.title+s.artist+s.key)&&!/^\s*\{new_song\}\s*$/im.test(s.text))
    check(['Умею','Хочу','Учу'].includes(s.level)&&typeof s.star==='boolean')
    check(Array.isArray(s.tags)&&s.tags.every(str))
  }
  for(const g of groups){
    check(str(g.name)&&g.name.trim()&&Array.isArray(g.ids))
    check(new Set(g.ids).size===g.ids.length&&g.ids.every(id=>ids.has(id)))
  }
}
