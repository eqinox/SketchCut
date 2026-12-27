/** Lower case, no spaces or dots, so "k 110", "K110" and "к110" all find K110. */
function searchKey(text: string): string {
  const latin: Record<string, string> = { к: 'k', а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', т: 't', х: 'x', в: 'b', м: 'm', н: 'h' }
  return text
    .toLowerCase()
    .replace(/[\s.·-]+/g, '')
    .replace(/[каеорстхвмн]/g, (ch) => latin[ch] ?? ch)
}

/** The decor names are English (White, Oak). A Bulgarian word finds them too. */
const BULGARIAN_COLOR_WORDS: [string, string[]][] = [
  ['бял', ['white']],
  ['бел', ['white']],
  ['сив', ['grey', 'gray']],
  ['черн', ['black', 'nero']],
  ['черен', ['black', 'nero']],
  ['антрацит', ['anthracite']],
  ['граф', ['graphite']],
  ['беж', ['beige']],
  ['кафяв', ['brown']],
  ['крем', ['cream', 'crema']],
  ['кашмир', ['cashmere']],
  ['пясъ', ['sand', 'sabbia']],
  ['зелен', ['green']],
  ['син', ['blue']],
  ['червен', ['red']],
  ['жълт', ['yellow']],
  ['розов', ['pink', 'rose']],
  ['дъб', ['oak']],
  ['орех', ['walnut']],
  ['бук', ['beech']],
  ['ясен', ['ash']],
  ['череш', ['cherry']],
  ['бор', ['pine']],
  ['бетон', ['concrete', 'beton', 'portland']],
  ['мрамор', ['marble', 'calacatta', 'venato', 'arosa', 'breccia', 'pietra', 'nebula', 'navona', 'galaxus', 'portobello', 'perlino', 'nero bronzo']],
  ['гранит', ['granite', 'andromeda', 'flint']],
  ['камък', ['stone', 'slate', 'travertin', 'tivoli', 'basanit']],
  ['метал', ['metal', 'platinium', 'oxid', 'iron', 'titan']],
  ['ръжд', ['rusty']],
  ['злат', ['gold']],
  ['сребр', ['silver']],
]

function bulgarianAliases(raw: string): string[] {
  const word = raw.replace(/[\s.·-]+/g, '')
  if (word.length < 3) return []
  const out: string[] = []
  for (const [stem, english] of BULGARIAN_COLOR_WORDS) {
    if (word.startsWith(stem) || stem.startsWith(word)) out.push(...english)
  }
  return out.map(searchKey)
}

/** Says whether a colour with these texts (code, name…) is what was typed. Null: nothing is typed. */
export function colorMatcher(query: string): ((...texts: string[]) => boolean) | null {
  const words = query.toLowerCase().split(/\s+/).filter((raw) => searchKey(raw))
  if (words.length === 0) return null
  // Both sides go through the same key, so Cyrillic and Latin look-alikes meet.
  const wanted = words.map((raw) => [searchKey(raw), ...bulgarianAliases(raw)])
  return (...texts) => {
    const keys = texts.map(searchKey)
    return wanted.every((options) => options.some((word) => keys.some((key) => key.includes(word))))
  }
}
