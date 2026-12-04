export interface Question {
  id: number | string
  year: number | string
  subject: string
  chapter: string
  question: string
  options?: string[] | null
  explanation?: string | null
  image?: string | null
  local_image?: string | null
}

export type QuestionStatus =
  | 'answered'
  | 'unanswered'
  | 'notVisited'
  | 'review'
  | 'answeredReview'

export interface ExamSession {
  subject: string
  questionIds: string[]
  answers: Record<string, string>
  markedIds: string[]
  visitedIds: string[]
  currentIndex: number
  durationSeconds: number
  expiresAt: number
  remainingSeconds: number
  status: 'active' | 'submitted'
}
