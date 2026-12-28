import { type Item, type Page, type RequestData, matches, rank } from './model'
const catalog = `16498|Attack on Titan|Shingeki no Kyojin|進撃の巨人|10/47347|2013|8.5
1535|Death Note||デスノート|1079/138100|2006|8.6
5114|Fullmetal Alchemist: Brotherhood|Hagane no Renkinjutsushi|鋼の錬金術師|1208/94745|2009|9.1
30276|One Punch Man||ワンパンマン|12/76049|2015|8.5
38000|Demon Slayer|Kimetsu no Yaiba|鬼滅の刃|1286/99889|2019|8.4
31964|My Hero Academia|Boku no Hero Academia|僕のヒーローアカデミア|10/78745|2016|7.8
20|Naruto||ナルト|13/17405|2002|8.0
11757|Sword Art Online||ソードアート・オンライン|11/39717|2012|7.2
11061|Hunter x Hunter|Hunter x Hunter (2011)|ハンター×ハンター|1337/99013|2011|9.0
22319|Tokyo Ghoul||東京喰種|5/64449|2014|7.8
32281|Your Name|Kimi no Na wa|君の名は|5/87048|2016|8.8
40748|Jujutsu Kaisen||呪術廻戦|1171/109222|2020|8.5
21|One Piece||ワンピース|6/73245|1999|8.7
9253|Steins;Gate||シュタインズ・ゲート|1935/127974|2011|9.1
1575|Code Geass|Hangyaku no Lelouch|コードギアス|5/50331|2006|8.7
1735|Naruto Shippuden|Naruto: Shippuuden|疾風伝|1565/111305|2007|8.3
19815|No Game No Life||ノーゲーム・ノーライフ|1074/111944|2014|8.0
4224|Toradora!||とらドラ！|13/22128|2008|8.0
1|Cowboy Bebop||カウボーイビバップ|4/19644|1998|8.8
20583|Haikyu!!|Haikyuu!!|ハイキュー!!|7/76014|2014|8.4
28851|A Silent Voice|Koe no Katachi|聲の形|1122/96435|2016|8.9
31240|Re:Zero|Re:Zero kara Hajimeru Isekai Seikatsu|リゼロ|1522/128039|2016|8.2
23755|The Seven Deadly Sins|Nanatsu no Taizai|七つの大罪|8/65409|2014|7.6
25777|Attack on Titan Season 2|Shingeki no Kyojin Season 2|進撃の巨人 2|4/84177|2017|8.5
44511|Chainsaw Man||チェンソーマン|1806/126216|2022|8.5
52991|Frieren: Beyond Journey’s End|Sousou no Frieren|葬送のフリーレン|1015/138006|2023|9.3`
const image = (kind: string, path: string) =>
  'https://cdn.myanimelist.net/images/' + kind + '/' + path + '.jpg'
const titles: Item[] = catalog.split('\n').map((s, i) => {
  const [id, name, sub, ja, path, year, score] = s.split('|')
  return {
    id: +id,
    name,
    sub,
    aliases: [ja],
    image: image('anime', path),
    year: +year,
    score: +score,
    format: ['32281', '28851'].includes(id) ? 'Movie' : 'TV',
    pop: 100 - i,
  }
})
const roles: Item[] = []
function add(
  actorId: number,
  name: string,
  photo: string,
  entries: [number, number, string, string][],
) {
  const actor = { id: actorId, name, image: image('voiceactors', photo) }
  for (const [show, id, who, path] of entries)
    roles.push({
      id,
      name: who,
      image: image('characters', path),
      actor,
      anime: titles.find((t) => t.id === show),
    })
}
add(672, 'Yuki Kaji', '3/89058', [
  [16498, 40882, 'Eren Yeager', '10/216895'],
  [25777, 40882, 'Eren Yeager', '10/216895'],
  [31964, 118489, 'Shoto Todoroki', '12/332527'],
  [23755, 72921, 'Meliodas', '2/255447'],
  [20583, 71267, 'Kenma Kozume', '10/417885'],
])
add(118, 'Hiroshi Kamiya', '1/66163', [
  [16498, 45627, 'Levi Ackerman', '2/241413'],
  [25777, 45627, 'Levi Ackerman', '2/241413'],
  [21, 13767, 'Trafalgar Law', '10/258757'],
])
add(65, 'Mamoru Miyano', '1/93220', [
  [1535, 80, 'Light Yagami', '6/63870'],
  [9253, 35252, 'Rintaro Okabe', '6/122643'],
])
export function sample({ kind, q, page, sort }: RequestData): Page {
  const search = ['anime', 'characters', 'people'].includes(kind)
  const entries =
    kind === 'anime'
      ? titles
      : kind === 'people'
        ? roles.map((r) => r.actor!)
        : kind === 'cast'
          ? roles.filter((r) => r.anime?.id === +q)
          : kind === 'roles'
            ? roles.filter((r) => r.actor?.id === +q)
            : kind === 'character'
              ? roles.filter((r) => r.id === +q)
              : roles
  const profile =
    kind === 'cast'
      ? titles.find((t) => t.id === +q)
      : kind === 'roles'
        ? entries[0]?.actor
        : kind === 'character'
          ? entries[0]
          : undefined
  const all = search
    ? rank(
        [
          ...new Map(
            entries.filter((r) => matches(r, q)).map((r) => [r.id, r]),
          ).values(),
        ],
        q,
        sort || 'Best match',
      )
    : entries
  return {
    sample: true,
    items: all.slice((page - 1) * 24, page * 24),
    profile,
    total: all.length,
    more: page * 24 < all.length,
  }
}
