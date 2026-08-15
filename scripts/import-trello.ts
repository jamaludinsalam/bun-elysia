// scripts/import-trello.ts
// Import JSON ke Trello via REST API.
// Cara pakai:
//   1. Dapatkan API key & token: https://trello.com/power-ups/admin → buat power-up → API key
//      Token: https://trello.com/1/authorize?expiration=never&scope=read,write,account&response_type=token&key=<API_KEY>
//   2. salin file ini → isi TRELLO_API_KEY & TRELLO_TOKEN
//   3. bun run scripts/import-trello.ts
// Struktur JSON: docs/trello_import.json { board, lists: [{ name, cards: [{ name, desc, labels }] }] }

const TRELLO_API_KEY = 'GANTI_DENGAN_API_KEY'
const TRELLO_TOKEN = 'GANTI_DENGAN_TOKEN'
const JSON_PATH = 'docs/trello_import.json'

const API = 'https://api.trello.com/1'

async function api(path: string, method = 'GET', body?: Record<string, unknown>) {
  const url = `${API}${path}${path.includes('?') ? '&' : '?'}key=${TRELLO_API_KEY}&token=${TRELLO_TOKEN}`
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    throw new Error(`Trello API ${method} ${path} → ${res.status}: ${await res.text()}`)
  }
  return res.json()
}

const data = await Bun.file(JSON_PATH).json()

// 1. Buat board
const board = await api('/boards', 'POST', {
  name: data.board.name,
  desc: data.board.desc ?? '',
  defaultLists: false,
})
console.log(`✓ Board dibuat: ${board.url}`)

// 2. Buat list + label
const listIds: Record<string, string> = {}
const labelIds: Record<string, string> = {}

const labelColorPool = ['green', 'yellow', 'orange', 'red', 'purple', 'blue', 'sky', 'lime', 'pink', 'black']

for (const list of data.lists) {
  const l = await api('/lists', 'POST', {
    idBoard: board.id,
    name: list.name,
  })
  listIds[list.name] = l.id
  console.log(`✓ List: ${list.name}`)
}

// Kumpulkan semua label unik
const allLabels = new Set<string>()
for (const list of data.lists) for (const card of list.cards) (card.labels ?? []).forEach((lab: string) => allLabels.add(lab))

for (const [i, lab] of [...allLabels].entries()) {
  const lbl = await api('/labels', 'POST', {
    idBoard: board.id,
    name: lab,
    color: labelColorPool[i % labelColorPool.length],
  })
  labelIds[lab] = lbl.id
}

// 3. Buat kartu
let count = 0
for (const list of data.lists) {
  for (const card of list.cards) {
    await api('/cards', 'POST', {
      idList: listIds[list.name],
      name: card.name,
      desc: card.desc ?? '',
      idLabels: (card.labels ?? []).map((lab: string) => labelIds[lab]).join(','),
    })
    count++
  }
}

console.log(`\nSelesai! ${count} kartu di-import ke: ${board.url}`)