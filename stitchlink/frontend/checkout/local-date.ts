// Part of checkout (to-do item 9).
// YYYY-MM-DD in the customer's own time zone. toISOString() uses UTC instead,
// which in California rolls over to tomorrow around 4 PM.
export function localDateString(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}
