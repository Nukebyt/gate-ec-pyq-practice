import type { Question } from './types'

export function sortQuestionsByYear(questions: Question[]): Question[] {
  return [...questions].sort((left, right) => {
    const leftYear = Number.parseInt(String(left.year), 10)
    const rightYear = Number.parseInt(String(right.year), 10)
    const yearDifference =
      (Number.isFinite(rightYear) ? rightYear : Number.NEGATIVE_INFINITY) -
      (Number.isFinite(leftYear) ? leftYear : Number.NEGATIVE_INFINITY)

    if (yearDifference !== 0 && Number.isFinite(yearDifference)) return yearDifference
    return String(left.id).localeCompare(String(right.id), undefined, { numeric: true })
  })
}

export function getSubjectCounts(questions: Question[]): Array<{ subject: string; count: number }> {
  const counts = new Map<string, number>()
  for (const question of questions) {
    counts.set(question.subject, (counts.get(question.subject) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([subject, count]) => ({ subject, count }))
    .sort((left, right) => left.subject.localeCompare(right.subject))
}

export function formatChapter(chapter: string): string {
  return chapter
    .replace(/[-_]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(Math.max(0, totalSeconds) / 60)
  const seconds = Math.max(0, totalSeconds) % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}
