import { useEffect, useRef, useState } from 'react'
import { LANGUAGES } from '../preferences/config'
import type { ConversationLanguage, UiLanguage } from '../preferences/config'
import {
  askQuestion, chatErrorMessage, ChatApiError, getAvailability, HISTORY_LIMIT, QUESTION_LIMIT,
} from '../services/chatApi'

interface Turn {
  id: string
  question: string
  answer: string
  safetyNotice: string
  source: 'ai' | 'safety'
  conversationLanguage: ConversationLanguage
  answerLanguage: ConversationLanguage
  safetyNoticeLanguage: ConversationLanguage
  language: string
}

interface ChatOptions {
  language: ConversationLanguage
  uiLanguage: UiLanguage
}

type Availability = 'checking' | 'configured' | 'unconfigured' | 'unavailable'
type LanguageState = Partial<Record<ConversationLanguage, string>>

function responseLanguage(value: string | undefined, fallback: ConversationLanguage): ConversationLanguage {
  const primary = value?.toLowerCase().split('-')[0]
  return primary && Object.hasOwn(LANGUAGES, primary) ? primary as ConversationLanguage : fallback
}

export function useHealthChat({ language, uiLanguage }: ChatOptions) {
  const [drafts, setDrafts] = useState<LanguageState>({})
  const [turns, setTurns] = useState<Turn[]>([])
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<LanguageState>({})
  const [online, setOnline] = useState(navigator.onLine)
  const [availability, setAvailability] = useState<Availability>('checking')
  const conversationIds = useRef<LanguageState>({})
  const request = useRef<AbortController | null>(null)
  const nextTurn = useRef(0)

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
      const active = request.current
      request.current = null
      active?.abort()
    }
  }, [])

  useEffect(() => {
    if (!online) {
      setAvailability('unavailable')
      return
    }
    const status = new AbortController()
    const timeout = window.setTimeout(() => status.abort(), 6000)
    let disposed = false
    setAvailability('checking')
    getAvailability(status.signal)
      .then((value) => { if (!disposed) setAvailability(value) })
      .catch(() => { if (!disposed) setAvailability('unavailable') })
      .finally(() => window.clearTimeout(timeout))
    return () => {
      disposed = true
      window.clearTimeout(timeout)
      status.abort()
    }
  }, [online])

  const draft = drafts[language] ?? ''
  const errorCode = errors[language]

  function setDraft(value: string) {
    setDrafts((current) => ({ ...current, [language]: value }))
  }

  function setError(code?: string) {
    setErrors((current) => ({ ...current, [language]: code }))
  }

  async function send() {
    const submitted = draft.trim()
    if (!submitted || request.current) return
    if (Array.from(submitted).length > QUESTION_LIMIT) {
      setError('question_too_long')
      return
    }
    if (!navigator.onLine) {
      setError('offline')
      return
    }

    const controller = new AbortController()
    request.current = controller
    setError()
    setLoading(true)
    const timeout = window.setTimeout(() => controller.abort(), 65000)
    const history = turns.filter((turn) => turn.source === 'ai' && turn.conversationLanguage === language)
      .slice(-HISTORY_LIMIT)
      .map(({ question, answer }) => ({ question, answer }))

    try {
      const response = await askQuestion(submitted, language, conversationIds.current[language], history, controller.signal)
      if (request.current !== controller) return
      conversationIds.current[language] = response.conversation_id
      const id = String(++nextTurn.current)
      const answerLanguage = responseLanguage(response.answer_language ?? response.language, language)
      setTurns((previous) => [...previous, {
        id,
        question: response.question,
        answer: response.answer,
        safetyNotice: response.safety_notice,
        source: response.metadata.source,
        conversationLanguage: language,
        answerLanguage,
        safetyNoticeLanguage: responseLanguage(response.safety_notice_language, answerLanguage),
        language: response.language ?? LANGUAGES[answerLanguage].locale,
      }])
      if (response.metadata.source === 'ai') setAvailability('configured')
      setDrafts((current) => (
        current[language]?.trim() === submitted ? { ...current, [language]: '' } : current
      ))
    } catch (failure) {
      if (request.current !== controller) return
      if (failure instanceof ChatApiError) {
        setError(failure.code)
        if (failure.code === 'ai_unconfigured') setAvailability('unconfigured')
      } else if (controller.signal.aborted) {
        setError('ai_timeout')
      } else {
        setAvailability('unavailable')
        setError('connection_error')
      }
    } finally {
      window.clearTimeout(timeout)
      if (request.current === controller) {
        request.current = null
        setLoading(false)
      }
    }
  }

  function clear() {
    const active = request.current
    request.current = null
    active?.abort()
    conversationIds.current = {}
    setTurns([])
    setDrafts({})
    setErrors({})
    setLoading(false)
  }

  const error = errorCode ? chatErrorMessage(errorCode, uiLanguage) : null
  return { draft, setDraft, turns, send, loading, error, clear, online, availability }
}
