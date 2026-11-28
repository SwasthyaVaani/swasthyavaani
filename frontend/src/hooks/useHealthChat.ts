import { useEffect, useRef, useState } from 'react'
import { askQuestion, ChatApiError, getAvailability, HISTORY_LIMIT, QUESTION_LIMIT } from '../services/chatApi'

interface Turn {
  id: string
  question: string
  answer: string
  safetyNotice: string
  source: 'ai' | 'safety'
}

type Availability = 'checking' | 'configured' | 'unconfigured' | 'unavailable'

export function useHealthChat() {
  const [draft, setDraft] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [online, setOnline] = useState(navigator.onLine)
  const [availability, setAvailability] = useState<Availability>('checking')
  const conversationId = useRef<string | undefined>(undefined)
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

  async function send() {
    const submitted = draft.trim()
    if (!submitted || request.current) return
    if (Array.from(submitted).length > QUESTION_LIMIT) {
      setError(`अपना सवाल ${QUESTION_LIMIT} अक्षरों तक रखें।`)
      return
    }
    if (!navigator.onLine) {
      setError('इंटरनेट कनेक्शन उपलब्ध नहीं है। कनेक्शन आने पर फिर भेजें।')
      return
    }

    const controller = new AbortController()
    request.current = controller
    setError(null)
    setLoading(true)
    const timeout = window.setTimeout(() => controller.abort(), 65000)
    const history = turns.filter(({ source }) => source === 'ai').slice(-HISTORY_LIMIT)
      .map(({ question, answer }) => ({ question, answer }))

    try {
      const response = await askQuestion(submitted, conversationId.current, history, controller.signal)
      if (request.current !== controller) return
      conversationId.current = response.conversation_id
      const id = String(++nextTurn.current)
      setTurns((previous) => [...previous, {
        id,
        question: response.question,
        answer: response.answer,
        safetyNotice: response.safety_notice,
        source: response.metadata.source,
      }])
      if (response.metadata.source === 'ai') setAvailability('configured')
      setDraft((current) => current.trim() === submitted ? '' : current)
    } catch (failure) {
      if (request.current !== controller) return
      if (failure instanceof ChatApiError) {
        setError(failure.message)
        if (failure.code === 'ai_unconfigured') setAvailability('unconfigured')
      } else if (controller.signal.aborted) {
        setError('जवाब मिलने में अधिक समय लग रहा है। फिर कोशिश करें।')
      } else {
        setAvailability('unavailable')
        setError('सेवा से संपर्क नहीं हो सका। कनेक्शन जाँचें और फिर कोशिश करें।')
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
    conversationId.current = undefined
    setTurns([])
    setDraft('')
    setError(null)
    setLoading(false)
  }

  return { draft, setDraft, turns, send, loading, error, clear, online, availability }
}
