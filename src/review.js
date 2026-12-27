export function reviewLabel(text,verified=false){
  const lines=text.split(/\r?\n/).filter(l=>!/^\s*(?:#|\{.*\}\s*$)/.test(l))
  let chords=false,words=false
  for(const line of lines){
    if(/\[[A-H][^\[\]]*\]/.test(line))chords=true
    if(/\p{L}{2}/u.test(line.replace(/\[[^\]]*\]/g,'')))words=true
  }
  if(!words)return 'Без текста'
  if(!chords)return 'Без аккордов'
  return verified?'ОК':'Проверить'
}
