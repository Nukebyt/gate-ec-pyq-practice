import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  FileCheck2,
  Flag,
  GraduationCap,
  Info,
  Lightbulb,
  RotateCcw,
  Send,
  X,
} from 'lucide-react'
import MathContent from './components/MathContent'
import {
  formatChapter,
  formatTime,
  getSubjectCounts,
  sortQuestionsByYear,
} from './lib/exam'
import type { ExamSession, Question, QuestionStatus } from './lib/types'

const STORAGE_KEY = 'gate-pyq-practice-session-v1'
const BASE_URL = import.meta.env.BASE_URL

type View = 'home' | 'exam' | 'summary'
type LoadResult = { session: ExamSession | null; error: string | null }

const statusStyles: Record<QuestionStatus, string> = {
  answered: 'bg-emerald-600 border-emerald-700 text-white',
  unanswered: 'bg-orange-500 border-orange-600 text-white',
  notVisited: 'bg-slate-200 border-slate-300 text-slate-700',
  review: 'bg-violet-600 border-violet-700 text-white',
  answeredReview: 'bg-violet-600 border-violet-700 text-white',
}

function isQuestion(value: unknown): value is Question {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return (
    (typeof record.id === 'number' || typeof record.id === 'string') &&
    (typeof record.year === 'number' || typeof record.year === 'string') &&
    typeof record.subject === 'string' &&
    typeof record.chapter === 'string' &&
    typeof record.question === 'string' &&
    (record.options === null ||
      record.options === undefined ||
      (Array.isArray(record.options) &&
        record.options.every((option) => typeof option === 'string')))
  )
}

function isExamSession(value: unknown): value is ExamSession {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  const questionIds = record.questionIds
  const answers = record.answers
  return (
    typeof record.subject === 'string' &&
    Array.isArray(questionIds) &&
    questionIds.length > 0 &&
    questionIds.every((id) => typeof id === 'string') &&
    Number.isInteger(record.currentIndex) &&
    Number(record.currentIndex) >= 0 &&
    Number(record.currentIndex) < questionIds.length &&
    Number.isFinite(record.durationSeconds) &&
    Number(record.durationSeconds) > 0 &&
    typeof record.expiresAt === 'number' &&
    Number.isFinite(record.remainingSeconds) &&
    (record.status === 'active' || record.status === 'submitted') &&
    Array.isArray(record.visitedIds) &&
    record.visitedIds.every((id) => typeof id === 'string') &&
    Array.isArray(record.markedIds) &&
    record.markedIds.every((id) => typeof id === 'string') &&
    !!answers &&
    typeof answers === 'object' &&
    !Array.isArray(answers) &&
    Object.values(answers).every((answer) => typeof answer === 'string')
  )
}

function readSavedSession(): LoadResult {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { session: null, error: null }

    const parsed: unknown = JSON.parse(raw)
    if (!isExamSession(parsed)) {
      return {
        session: null,
        error: 'Saved progress is in an unsupported format. You can start a new practice session.',
      }
    }

    if (parsed.status === 'active') {
      const remainingSeconds = Math.max(
        0,
        Math.ceil((parsed.expiresAt - Date.now()) / 1000),
      )
      return {
        session: {
          ...parsed,
          remainingSeconds,
          status: remainingSeconds === 0 ? 'submitted' : 'active',
        },
        error: null,
      }
    }

    return { session: parsed, error: null }
  } catch {
    return {
      session: null,
      error: 'Saved progress could not be read from this browser. You can start a new practice session.',
    }
  }
}

function getImageUrl(question: Question): string | null {
  if (!question.local_image) return null
  const filename = question.local_image.split(/[\\/]/).pop()
  if (!filename) return null
  return `${BASE_URL}data/assets/question_images/${encodeURIComponent(filename)}`
}

function App() {
  const [questions, setQuestions] = useState<Question[]>([])
  const [loading, setLoading] = useState(true)
  const [databaseError, setDatabaseError] = useState<string | null>(null)
  const [savedLoad] = useState<LoadResult>(readSavedSession)
  const [exam, setExam] = useState<ExamSession | null>(savedLoad.session)
  const [storageError, setStorageError] = useState<string | null>(savedLoad.error)
  const [view, setView] = useState<View>('home')
  const [selectedSubject, setSelectedSubject] = useState('')
  const [durationInput, setDurationInput] = useState('60')
  const [showCalculator, setShowCalculator] = useState(false)
  const [showInstructions, setShowInstructions] = useState(false)
  const [showSolution, setShowSolution] = useState(false)
  const [imageUnavailable, setImageUnavailable] = useState(false)

  useEffect(() => {
    let active = true

    async function loadDatabase() {
      try {
        const response = await fetch(`${BASE_URL}data/local_questions.json`)
        if (!response.ok) {
          throw new Error(`Question database request failed (${response.status}).`)
        }

        const result: unknown = await response.json()
        if (!Array.isArray(result) || !result.every(isQuestion)) {
          throw new Error('The local question database has an unexpected format.')
        }

        if (active) {
          setQuestions(result)
          setLoading(false)
        }
      } catch (error) {
        if (active) {
          setDatabaseError(
            error instanceof Error ? error.message : 'The question database could not be loaded.',
          )
          setLoading(false)
        }
      }
    }

    void loadDatabase()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    try {
      if (exam) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(exam))
      } else {
        window.localStorage.removeItem(STORAGE_KEY)
      }
    } catch {
      // Persistence errors need to be visible even though saving runs as an effect.
      // oxlint-disable-next-line react/set-state-in-effect
      setStorageError('Progress could not be saved in this browser. Keep this tab open during practice.')
    }
  }, [exam])

  const subjectCounts = useMemo(() => getSubjectCounts(questions), [questions])
  const questionLookup = useMemo(
    () => new Map(questions.map((question) => [String(question.id), question])),
    [questions],
  )
  const examQuestions = useMemo(() => {
    if (!exam) return []
    return exam.questionIds
      .map((id) => questionLookup.get(id))
      .filter((question): question is Question => question !== undefined)
  }, [exam, questionLookup])
  const currentQuestion = examQuestions[exam?.currentIndex ?? -1]
  const durationMinutes = Number(durationInput)
  const durationIsValid =
    Number.isInteger(durationMinutes) && durationMinutes >= 1 && durationMinutes <= 180
  const activeSession = exam?.status === 'active'
  const expiresAt = exam?.expiresAt

  useEffect(() => {
    if (!activeSession || expiresAt === undefined) return

    const tick = () => {
      const secondsLeft = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000))
      if (secondsLeft === 0) setView('summary')
      setExam((current) => {
        if (!current || current.status !== 'active') return current
        if (secondsLeft === 0) {
          return { ...current, status: 'submitted', remainingSeconds: 0 }
        }
        return current.remainingSeconds === secondsLeft
          ? current
          : { ...current, remainingSeconds: secondsLeft }
      })
    }

    const timerId = window.setInterval(tick, 1000)
    return () => window.clearInterval(timerId)
  }, [activeSession, expiresAt])

  function startExam(subject: string) {
    const duration = Number(durationInput)
    if (!Number.isInteger(duration) || duration < 1 || duration > 180) return

    if (
      exam?.status === 'active' &&
      !window.confirm('Starting a new exam will replace your saved practice session. Continue?')
    ) {
      return
    }

    const ordered = sortQuestionsByYear(questions.filter((question) => question.subject === subject))
    if (ordered.length === 0) return

    const durationSeconds = duration * 60
    const nextExam: ExamSession = {
      subject,
      questionIds: ordered.map((question) => String(question.id)),
      answers: {},
      markedIds: [],
      visitedIds: [String(ordered[0].id)],
      currentIndex: 0,
      durationSeconds,
      expiresAt: Date.now() + durationSeconds * 1000,
      remainingSeconds: durationSeconds,
      status: 'active',
    }

    setExam(nextExam)
    setSelectedSubject(subject)
    setShowSolution(false)
    setImageUnavailable(false)
    setStorageError(null)
    setView('exam')
  }

  function openSavedExam() {
    if (!exam) return
    const availableIds = new Set(
      questions
        .filter((question) => question.subject === exam.subject)
        .map((question) => String(question.id)),
    )
    if (exam.questionIds.some((id) => !availableIds.has(id))) {
      setStorageError('This saved session does not match the current database. Start a new session to continue.')
      return
    }

    setShowSolution(false)
    setImageUnavailable(false)
    setStorageError(null)
    setView(exam.status === 'submitted' ? 'summary' : 'exam')
  }

  function discardSavedSession() {
    if (
      exam?.status === 'active' &&
      !window.confirm('Discard this saved practice session? This cannot be undone.')
    ) {
      return
    }

    setExam(null)
    setSelectedSubject('')
    setStorageError(null)
  }

  function updateExam(update: (current: ExamSession) => ExamSession) {
    setExam((current) => (current ? update(current) : current))
  }

  function visitQuestion(index: number) {
    if (!exam || index < 0 || index >= examQuestions.length) return
    const id = exam.questionIds[index]
    setShowSolution(false)
    setImageUnavailable(false)
    updateExam((current) => ({
      ...current,
      currentIndex: index,
      visitedIds: current.visitedIds.includes(id)
        ? current.visitedIds
        : [...current.visitedIds, id],
    }))
  }

  function nextQuestion() {
    if (!exam) return
    if (exam.currentIndex < examQuestions.length - 1) {
      visitQuestion(exam.currentIndex + 1)
    }
  }

  function setAnswer(value: string) {
    if (!exam || !currentQuestion || exam.status !== 'active') return
    const id = String(currentQuestion.id)
    updateExam((current) => {
      const answers = { ...current.answers }
      if (value) answers[id] = value
      else delete answers[id]
      return { ...current, answers }
    })
  }

  function clearResponse() {
    if (!exam || !currentQuestion || exam.status !== 'active') return
    const id = String(currentQuestion.id)
    updateExam((current) => {
      const answers = { ...current.answers }
      delete answers[id]
      return { ...current, answers }
    })
  }

  function markAndNext() {
    if (!exam || !currentQuestion || exam.status !== 'active') return
    const id = String(currentQuestion.id)
    updateExam((current) => ({
      ...current,
      markedIds: current.markedIds.includes(id)
        ? current.markedIds
        : [...current.markedIds, id],
    }))
    nextQuestion()
  }

  function submitExam(confirmed: boolean) {
    if (!exam || exam.status !== 'active') return
    if (
      confirmed &&
      !window.confirm('Submit this practice session? You can review your responses afterward.')
    ) {
      return
    }

    updateExam((current) => ({
      ...current,
      status: 'submitted',
      remainingSeconds: 0,
    }))
    setView('summary')
  }

  function getQuestionStatus(index: number): QuestionStatus {
    if (!exam) return 'notVisited'
    const id = exam.questionIds[index]
    const answered = Boolean(exam.answers[id]?.trim())
    const marked = exam.markedIds.includes(id)
    const visited = exam.visitedIds.includes(id)

    if (marked && answered) return 'answeredReview'
    if (marked) return 'review'
    if (!visited) return 'notVisited'
    return answered ? 'answered' : 'unanswered'
  }

  const answeredCount = exam
    ? Object.values(exam.answers).filter((answer) => Boolean(answer.trim())).length
    : 0
  const markedCount = exam?.markedIds.length ?? 0
  const imageUrl = currentQuestion ? getImageUrl(currentQuestion) : null
  const currentAnswer = currentQuestion && exam
    ? exam.answers[String(currentQuestion.id)] ?? ''
    : ''

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-100 text-sm text-slate-600">
        Loading the local GATE question bank…
      </div>
    )
  }

  if (databaseError) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-100 p-6">
        <section className="max-w-lg rounded-xl border border-rose-200 bg-white p-7 shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">Question bank unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">{databaseError}</p>
          <p className="mt-3 text-xs text-slate-500">
            Run the app from its Vite development server so its local data files can be served.
          </p>
        </section>
      </main>
    )
  }

  if (view === 'summary' && exam) {
    return (
      <SummaryScreen
        exam={exam}
        answeredCount={answeredCount}
        markedCount={markedCount}
        onReview={() => setView('exam')}
        onHome={() => setView('home')}
      />
    )
  }

  if (view === 'exam' && exam) {
    if (!currentQuestion || examQuestions.length !== exam.questionIds.length) {
      return (
        <main className="grid min-h-screen place-items-center bg-slate-100 p-6">
          <section className="max-w-lg rounded-xl border border-amber-200 bg-white p-7 shadow-sm">
            <h1 className="text-lg font-bold text-slate-900">Saved session needs attention</h1>
            <p className="mt-2 text-sm text-slate-600">
              Some saved question IDs are not present in the current local database.
            </p>
            <button
              className="mt-5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white"
              onClick={() => setView('home')}
            >
              Return to subjects
            </button>
          </section>
        </main>
      )
    }

    return (
      <div className="flex min-h-screen flex-col bg-slate-100">
        <header className="shrink-0">
          <div className="flex h-9 items-center justify-between bg-slate-800 px-4 text-xs font-semibold text-slate-100">
            <div className="flex items-center gap-2">
              <GraduationCap size={16} className="text-amber-300" />
              <span>GATE PYQ Practice</span>
            </div>
            <div className="flex items-center gap-4">
              <span className="hidden text-slate-300 sm:inline">Question paper</span>
              <button
                className="text-slate-200 hover:text-white"
                onClick={() => setView('home')}
              >
                Save &amp; exit
              </button>
              <button
                className="flex items-center gap-1.5 text-slate-200 hover:text-white"
                onClick={() => setShowInstructions(true)}
              >
                <CircleHelp size={15} />
                Instructions
              </button>
            </div>
          </div>
          <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2 sm:px-6">
            <div className="flex items-center gap-3">
              <span className="rounded bg-sky-600 px-3 py-1.5 text-sm font-semibold text-white">
                {exam.subject}
              </span>
              <span className="hidden text-xs text-slate-500 sm:inline">
                {examQuestions.length} questions
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                onClick={() => setShowCalculator(true)}
              >
                <Calculator size={15} className="text-amber-600" />
                Calculator
              </button>
              <div
                aria-live="polite"
                className={`flex min-w-32 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-bold tabular-nums ${
                  exam.remainingSeconds <= 300 && exam.status === 'active'
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-slate-100 text-slate-800'
                }`}
              >
                <Clock3 size={16} />
                <span>Time left</span>
                <span>{formatTime(exam.remainingSeconds)}</span>
              </div>
            </div>
          </div>
        </header>

        <div className="mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 flex-col bg-white shadow-sm lg:my-3 lg:h-[calc(100vh-116px)] lg:min-h-[520px] lg:flex-none lg:flex-row">
          <main className="flex min-h-[440px] min-w-0 flex-1 flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3 sm:px-8">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <span className="text-sky-700">
                  Question {String(exam.currentIndex + 1).padStart(2, '0')}
                </span>
                <span className="text-slate-300">•</span>
                <span>
                  {currentQuestion.options?.length
                    ? 'MCQ · Single select'
                    : 'Numerical answer'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                  {currentQuestion.year}
                </span>
                <span className="max-w-52 truncate" title={formatChapter(currentQuestion.chapter)}>
                  {formatChapter(currentQuestion.chapter)}
                </span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-8 sm:py-7">
              <div className="mb-5 flex items-center justify-between">
                <h1 className="text-base font-bold text-slate-900">
                  Question No. {exam.currentIndex + 1}
                </h1>
                <span className="text-xs text-slate-400">
                  {exam.currentIndex + 1} of {examQuestions.length}
                </span>
              </div>

              <div className="question-copy text-[15px] leading-7 text-slate-800">
                <MathContent content={currentQuestion.question} />
              </div>

              {currentQuestion.image && (
                <div className="my-5">
                  {imageUrl && !imageUnavailable ? (
                    <img
                      src={imageUrl}
                      alt={`Diagram for question ${exam.currentIndex + 1}`}
                      className="max-h-[360px] max-w-full rounded border border-slate-200 bg-white object-contain p-2"
                      onError={() => setImageUnavailable(true)}
                    />
                  ) : (
                    <div className="inline-flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      <Info size={14} />
                      Image unavailable in the local question bank.
                    </div>
                  )}
                </div>
              )}

              {currentQuestion.options?.length ? (
                <fieldset className="mt-6 space-y-3" disabled={exam.status === 'submitted'}>
                  <legend className="sr-only">Answer choices</legend>
                  {currentQuestion.options.map((option, index) => {
                    const value = String(index)
                    const checked = currentAnswer === value
                    return (
                      <label
                        key={`${currentQuestion.id}-${index}`}
                        className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-3 transition-colors ${
                          checked
                            ? 'border-blue-400 bg-blue-50'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                        } ${exam.status === 'submitted' ? 'cursor-default' : ''}`}
                      >
                        <input
                          type="radio"
                          name={`answer-${currentQuestion.id}`}
                          value={value}
                          checked={checked}
                          onChange={() => setAnswer(value)}
                          className="mt-1 size-4 accent-blue-700"
                        />
                        <span className="grid size-6 shrink-0 place-items-center rounded-full border border-slate-300 bg-white text-[11px] font-bold text-slate-600">
                          {String.fromCharCode(65 + index)}
                        </span>
                        <span className="min-w-0 flex-1 text-sm leading-6 text-slate-800">
                          <MathContent content={option} />
                        </span>
                      </label>
                    )
                  })}
                </fieldset>
              ) : (
                <div className="mt-7 max-w-md">
                  <label
                    htmlFor={`answer-${currentQuestion.id}`}
                    className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Your numerical response
                  </label>
                  <input
                    id={`answer-${currentQuestion.id}`}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    disabled={exam.status === 'submitted'}
                    value={currentAnswer}
                    onChange={(event) => setAnswer(event.target.value)}
                    placeholder="Enter your answer"
                    className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
                  />
                </div>
              )}

              {showSolution && (
                <section className="mt-7 rounded-lg border border-emerald-200 bg-emerald-50/60">
                  <div className="flex items-center gap-2 border-b border-emerald-200 px-4 py-3 text-sm font-bold text-emerald-900">
                    <Lightbulb size={17} />
                    Solution / explanation
                  </div>
                  <div className="question-copy px-4 py-4 text-sm leading-6 text-slate-700">
                    {currentQuestion.explanation?.trim() ? (
                      <MathContent content={currentQuestion.explanation} />
                    ) : (
                      <p>No explanation is provided for this question in the local database.</p>
                    )}
                  </div>
                </section>
              )}
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  disabled={exam.status === 'submitted'}
                  onClick={markAndNext}
                  className="inline-flex items-center gap-2 rounded-md border border-violet-300 bg-white px-3 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-50 disabled:opacity-50 sm:px-4"
                >
                  <Flag size={14} />
                  Mark for Review &amp; Next
                </button>
                <button
                  disabled={exam.status === 'submitted'}
                  onClick={clearResponse}
                  className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:px-4"
                >
                  <RotateCcw size={14} />
                  Clear Response
                </button>
                <button
                  onClick={() => setShowSolution((open) => !open)}
                  aria-expanded={showSolution}
                  className="inline-flex items-center gap-2 rounded-md border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 sm:px-4"
                >
                  <Lightbulb size={14} />
                  {showSolution ? 'Hide Solution' : 'Show Solution'}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => visitQuestion(exam.currentIndex - 1)}
                  disabled={exam.currentIndex === 0}
                  aria-label="Previous question"
                  className="grid size-9 place-items-center rounded-md border border-slate-300 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ArrowLeft size={16} />
                </button>
                <button
                  onClick={nextQuestion}
                  disabled={exam.currentIndex >= examQuestions.length - 1 || exam.status === 'submitted'}
                  className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300 sm:px-5"
                >
                  Save &amp; Next
                  <ArrowRight size={15} />
                </button>
              </div>
            </footer>
          </main>

          <aside className="flex w-full shrink-0 flex-col border-t border-slate-200 bg-sky-50/70 lg:w-[306px] lg:border-l lg:border-t-0">
            <div className="border-b border-slate-200 bg-white px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="grid size-10 place-items-center rounded-full bg-slate-100 text-slate-500">
                  <GraduationCap size={22} />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-800">Practice session</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">Progress is saved on this device</p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-[10px] text-slate-600">
                <StatusLegend status="answered" label="Answered" />
                <StatusLegend status="unanswered" label="Not answered" />
                <StatusLegend status="notVisited" label="Not visited" />
                <StatusLegend status="review" label="Marked for review" />
                <StatusLegend status="answeredReview" label="Answered & marked" />
              </div>
            </div>

            <div className="flex items-center justify-between bg-sky-700 px-4 py-2.5 text-sm font-bold text-white">
              <span className="truncate">{exam.subject}</span>
              <ChevronDown size={16} />
            </div>
            <div className="min-h-28 flex-1 overflow-y-auto p-4">
              <div className="mb-3 flex items-center justify-between text-[11px] text-slate-500">
                <span>Question palette</span>
                <span>{answeredCount} answered</span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {examQuestions.map((question, index) => {
                  const status = getQuestionStatus(index)
                  const current = index === exam.currentIndex
                  return (
                    <button
                      key={String(question.id)}
                      title={`Question ${index + 1}: ${status.replace(/[A-Z]/g, ' $&').toLowerCase()}`}
                      aria-label={`Go to question ${index + 1}, ${status}`}
                      aria-current={current ? 'step' : undefined}
                      onClick={() => visitQuestion(index)}
                      className={`relative grid h-9 min-w-0 place-items-center rounded-t-md border-b-[3px] text-xs font-bold transition-transform hover:-translate-y-0.5 ${statusStyles[status]} ${
                        current ? 'ring-2 ring-blue-300 ring-offset-1' : ''
                      }`}
                    >
                      {index + 1}
                      {status === 'answeredReview' && (
                        <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border border-white bg-emerald-400" />
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-slate-200 bg-white p-3 text-[11px] text-slate-600">
              <div>Unanswered <strong className="text-slate-900">{examQuestions.length - answeredCount}</strong></div>
              <div>For review <strong className="text-slate-900">{markedCount}</strong></div>
            </div>
            <div className="border-t border-slate-200 bg-white p-3">
              <button
                onClick={() => submitExam(true)}
                disabled={exam.status === 'submitted'}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-sky-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-sky-700 disabled:bg-slate-300"
              >
                <Send size={15} />
                Submit examination
              </button>
            </div>
          </aside>
        </div>

        {showCalculator && (
          <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-slate-950/25 p-3 pt-10 sm:pt-20">
            <section
              aria-label="Scientific calculator"
              className="w-[min(490px,calc(100vw-24px))] overflow-hidden rounded-lg border border-slate-300 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between bg-blue-700 px-4 py-2 text-sm font-semibold text-white">
                <span>Scientific Calculator</span>
                <button
                  aria-label="Close calculator"
                  onClick={() => setShowCalculator(false)}
                  className="rounded p-1 hover:bg-blue-600"
                >
                  <X size={17} />
                </button>
              </div>
              <iframe
                title="Scientific calculator"
                src={`${BASE_URL}calculator/popup.html`}
                className="block h-[390px] w-full border-0"
              />
            </section>
          </div>
        )}

        {showInstructions && <InstructionsModal onClose={() => setShowInstructions(false)} />}
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-slate-800 text-white">
        <div className="mx-auto flex h-11 max-w-7xl items-center justify-between px-5 sm:px-8">
          <div className="flex items-center gap-2.5">
            <GraduationCap size={20} className="text-amber-300" />
            <span className="text-sm font-bold tracking-wide">GATE PYQ Practice</span>
          </div>
          <span className="text-xs text-slate-300">Previous Year Questions</span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-12">
        {storageError && (
          <div role="status" className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {storageError}
          </div>
        )}

        {exam && (
          <section className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-blue-200 bg-blue-50 px-5 py-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-blue-700">
                {exam.status === 'active' ? 'Saved practice session' : 'Last session summary'}
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {exam.subject} · {exam.questionIds.length} questions
              </p>
            </div>
            <button
              onClick={openSavedExam}
              className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              {exam.status === 'active' ? 'Resume exam' : 'View summary'}
              <ChevronRight size={16} />
            </button>
            <button
              onClick={discardSavedSession}
              className="rounded-md border border-blue-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-blue-100"
            >
              Clear saved session
            </button>
          </section>
        )}

        <section className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-sky-700">Practice by subject</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Choose your GATE paper
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
            Select a subject to practise its previous-year questions, ordered from newest to oldest.
            Your responses are saved locally as you work.
          </p>
        </section>

        <section aria-label="Available subjects">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800">Available subjects</h2>
            <span className="text-xs text-slate-500">{subjectCounts.length} papers</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {subjectCounts.map(({ subject, count }, index) => {
              const selected = selectedSubject === subject
              return (
                <button
                  key={subject}
                  aria-pressed={selected}
                  onClick={() => setSelectedSubject(subject)}
                  className={`group flex min-h-24 items-center justify-between rounded-xl border bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md ${
                    selected ? 'border-blue-600 ring-2 ring-blue-100' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`grid size-10 place-items-center rounded-lg text-sm font-bold ${
                      selected ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-600 group-hover:bg-blue-50 group-hover:text-blue-700'
                    }`}>
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-slate-900">{subject}</span>
                      <span className="mt-1 block text-xs text-slate-500">
                        {count.toLocaleString()} questions
                      </span>
                    </span>
                  </div>
                  <ChevronRight size={17} className={selected ? 'text-blue-700' : 'text-slate-300'} />
                </button>
              )
            })}
          </div>
        </section>

        <section className="mt-8 flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <div className="max-w-lg">
            <label htmlFor="exam-duration" className="block text-sm font-bold text-slate-800">
              Examination duration
            </label>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Choose a timer from 1 to 180 minutes. You can practise without a topic filter.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <input
                id="exam-duration"
                aria-label="Examination duration in minutes"
                type="number"
                min={1}
                max={180}
                value={durationInput}
                onChange={(event) => setDurationInput(event.target.value)}
                className="w-24 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              <span className="text-xs text-slate-500">minutes</span>
              {!durationIsValid && (
                <span className="text-xs text-rose-600">Enter a whole number from 1 to 180.</span>
              )}
            </div>
          </div>
          <button
            disabled={!selectedSubject || !durationIsValid}
            onClick={() => startExam(selectedSubject)}
            className="inline-flex min-w-48 items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            Start practice
            <ArrowRight size={16} />
          </button>
        </section>

        <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-slate-500">
          <Info size={14} className="mt-0.5 shrink-0" />
          The local question bank does not provide authoritative answer keys. This app records your
          responses and displays supplied explanations, but does not calculate correctness or scores.
        </p>
      </main>
    </div>
  )
}

function StatusLegend({ status, label }: { status: QuestionStatus; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className={`inline-block size-3 rounded-sm border ${statusStyles[status]}`} />
      <span>{label}</span>
    </div>
  )
}

function SummaryScreen({
  exam,
  answeredCount,
  markedCount,
  onReview,
  onHome,
}: {
  exam: ExamSession
  answeredCount: number
  markedCount: number
  onReview: () => void
  onHome: () => void
}) {
  const unansweredCount = exam.questionIds.length - answeredCount
  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-slate-800 text-white">
        <div className="mx-auto flex h-11 max-w-5xl items-center gap-2.5 px-5">
          <GraduationCap size={20} className="text-amber-300" />
          <span className="text-sm font-bold">GATE PYQ Practice</span>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8 sm:py-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
          <div className="grid size-12 place-items-center rounded-full bg-emerald-50 text-emerald-700">
            <FileCheck2 size={25} />
          </div>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
            Practice session submitted
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Your examination summary</h1>
          <p className="mt-2 text-sm text-slate-600">
            {exam.subject} · {exam.questionIds.length} questions
          </p>

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            <SummaryStat label="Answered" count={answeredCount} tone="green" />
            <SummaryStat label="Unanswered" count={unansweredCount} tone="amber" />
            <SummaryStat label="Marked for review" count={markedCount} tone="purple" />
          </div>

          <div className="mt-6 flex items-start gap-2 rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-xs leading-5 text-blue-900">
            <Info size={15} className="mt-0.5 shrink-0" />
            No answer key is included in this question bank, so this summary reports response status
            only and does not infer a score.
          </div>

          <div className="mt-7 flex flex-wrap gap-3">
            <button
              onClick={onReview}
              className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
            >
              <BookOpen size={16} />
              Review responses
            </button>
            <button
              onClick={onHome}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Return to subjects
            </button>
          </div>
        </section>
      </main>
    </div>
  )
}

function SummaryStat({
  label,
  count,
  tone,
}: {
  label: string
  count: number
  tone: 'green' | 'amber' | 'purple'
}) {
  const tones = {
    green: 'bg-emerald-50 text-emerald-800 border-emerald-100',
    amber: 'bg-orange-50 text-orange-800 border-orange-100',
    purple: 'bg-violet-50 text-violet-800 border-violet-100',
  }
  return (
    <div className={`rounded-xl border p-4 ${tones[tone]}`}>
      <p className="text-xs font-semibold">{label}</p>
      <p className="mt-2 text-3xl font-bold tabular-nums">{count}</p>
    </div>
  )
}

function InstructionsModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="instructions-title"
        className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="instructions-title" className="text-lg font-bold text-slate-900">
              Practice instructions
            </h2>
            <p className="mt-1 text-xs text-slate-500">GATE PYQ Practice</p>
          </div>
          <button
            aria-label="Close instructions"
            onClick={onClose}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>
        <ul className="mt-5 space-y-3 text-sm leading-6 text-slate-700">
          <li>Use the question palette to jump between questions; your response is saved as you select it.</li>
          <li>Choose one option for multiple-choice questions. Numerical questions accept a typed response.</li>
          <li>Mark for Review &amp; Next marks the current question and moves forward.</li>
          <li>Show Solution displays only the explanation supplied with the local question record.</li>
          <li>Submit ends the timer. You can review responses afterward.</li>
        </ul>
        <button
          onClick={onClose}
          className="mt-6 rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
        >
          Understood
        </button>
      </section>
    </div>
  )
}

export default App
