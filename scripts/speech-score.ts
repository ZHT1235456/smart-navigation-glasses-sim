// Count Levenshtein operations over Unicode code points.
export function edits(reference: string, hypothesis: string) {
  const ref = Array.from(reference),
    pred = Array.from(hypothesis)
  let prev = Array.from({ length: pred.length + 1 }, (_, i) => i)
  for (let i = 1; i <= ref.length; i++) {
    const next = [i]
    for (let j = 1; j <= pred.length; j++)
      next[j] = Math.min(prev[j] + 1, next[j - 1] + 1, prev[j - 1] + Number(ref[i - 1] !== pred[j - 1]))
    prev = next
  }
  return prev[pred.length]
}
