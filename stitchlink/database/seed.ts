export {}

type SeedDocument = {
  name: string
  fields: Record<string, { stringValue?: string; integerValue?: number }>
}

const host = process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080'
const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? 'stitchlink-fa8ad'
const baseUrl = `http://${host}/v1/projects/${projectId}/databases/(default)/documents`

const services: SeedDocument[] = [
  { name: 'zipper', fields: { name: { stringValue: 'Fix zipper' }, price: { stringValue: '$18' }, turnaround: { stringValue: '2–3 days' } } },
  { name: 'button', fields: { name: { stringValue: 'Replace button' }, price: { stringValue: '$8' }, turnaround: { stringValue: '1–2 days' } } },
  { name: 'hole', fields: { name: { stringValue: 'Fix a hole' }, price: { stringValue: '$15' }, turnaround: { stringValue: '2–3 days' } } },
  { name: 'pants-hem', fields: { name: { stringValue: 'Hem pants' }, price: { stringValue: '$20' }, turnaround: { stringValue: '1–2 days' } } },
  { name: 'top-hem', fields: { name: { stringValue: 'Hem top' }, price: { stringValue: '$18' }, turnaround: { stringValue: '1–2 days' } } },
]

async function put(collection: string, document: SeedDocument) {
  const response = await fetch(`${baseUrl}/${collection}/${document.name}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ fields: document.fields }),
  })
  if (!response.ok) throw new Error(`${response.status} ${await response.text()}`)
}

async function main() {
  for (const service of services) await put('services', service)
  console.log(`Seeded ${services.length} services into ${host}. Orders use backend/data/sample.ts until Firestore writes are enabled.`)
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})