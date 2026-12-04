import { describe, expect, it } from 'vitest'
import { formatChapter, formatTime, getSubjectCounts, sortQuestionsByYear } from './exam'
import type { Question } from './types'

const questions: Question[] = [
  { id: 2, year: '2023', subject: 'Physics', chapter: 'waves', question: 'Q2' },
  { id: 3, year: '2025', subject: 'Physics', chapter: 'waves', question: 'Q3' },
  { id: 1, year: '2025', subject: 'Mathematics', chapter: 'linear-algebra', question: 'Q1' },
]

describe('exam utilities', () => {
  it('sorts newest first without mutating the source array', () => {
    const sorted = sortQuestionsByYear(questions)
    expect(sorted.map((question) => question.id)).toEqual([1, 3, 2])
    expect(questions.map((question) => question.id)).toEqual([2, 3, 1])
  })

  it('counts questions by subject and formats chapter names', () => {
    expect(getSubjectCounts(questions)).toEqual([
      { subject: 'Mathematics', count: 1 },
      { subject: 'Physics', count: 2 },
    ])
    expect(formatChapter('linear-algebra')).toBe('Linear Algebra')
  })

  it('formats the countdown as minutes and seconds', () => {
    expect(formatTime(3599)).toBe('59:59')
    expect(formatTime(0)).toBe('00:00')
  })
})
