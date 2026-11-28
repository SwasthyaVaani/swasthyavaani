import type { ConversationLanguage, UiLanguage } from '../preferences/config'

export const QUESTION_LIMIT = 1200
export const HISTORY_LIMIT = 4

export interface ChatContext {
  question: string
  answer: string
}

interface ChatResponse extends ChatContext {
  language: string
  conversation_language: ConversationLanguage
  answer_language: ConversationLanguage
  safety_notice_language: ConversationLanguage
  conversation_id: string
  safety_notice: string
  metadata: { source: 'ai' | 'safety'; model: string | null }
}

interface HealthResponse {
  status: 'ok'
  services: { ai: 'configured' | 'unconfigured' }
}

export class ChatApiError extends Error {
  constructor(public readonly code: string) {
    super(code)
  }
}

const messages = {
  question_too_long: {
    en: `Keep your question within ${QUESTION_LIMIT} characters.`,
    hi: `अपना सवाल ${QUESTION_LIMIT} अक्षरों तक रखें।`,
  },
  offline: {
    en: 'You are offline. Reconnect and send your question again.',
    hi: 'इंटरनेट कनेक्शन उपलब्ध नहीं है। कनेक्शन आने पर फिर भेजें।',
  },
  connection_error: {
    en: 'The service could not be reached. Check your connection and try again.',
    hi: 'सेवा से संपर्क नहीं हो सका। कनेक्शन जाँचें और फिर कोशिश करें।',
  },
  invalid_request: {
    en: 'Check your question and conversation settings and try again.',
    hi: 'अपना सवाल और बातचीत की सेटिंग जाँचें और फिर कोशिश करें।',
  },
  request_too_large: {
    en: 'This conversation is too large to send. Shorten your question or clear the conversation.',
    hi: 'यह बातचीत भेजने के लिए बहुत बड़ी है। सवाल छोटा करें या बातचीत साफ़ करें।',
  },
  ai_unconfigured: {
    en: 'AI replies need an API key configured on the server.',
    hi: 'AI सेवा के लिए अभी सर्वर पर API कुंजी सेट करनी है।',
  },
  ai_configuration_error: {
    en: 'The AI service is not configured correctly. Your question is still here.',
    hi: 'AI सेवा की सेटिंग में समस्या है। आपका सवाल यहीं है।',
  },
  ai_timeout: {
    en: 'The reply is taking too long. Try sending your question again.',
    hi: 'जवाब मिलने में अधिक समय लग रहा है। फिर कोशिश करें।',
  },
  ai_rate_limited: {
    en: 'The AI service has reached its request limit. Try again in a moment.',
    hi: 'AI सेवा की अनुरोध सीमा पूरी हो गई है। कुछ देर बाद फिर कोशिश करें।',
  },
  ai_question_blocked: {
    en: 'The AI service could not answer this question. Try wording it differently.',
    hi: 'इस सवाल का जवाब नहीं दिया जा सका। सवाल को दूसरे शब्दों में लिखें।',
  },
  ai_unavailable: {
    en: 'The AI service could not reply right now. Try again shortly.',
    hi: 'AI सेवा से अभी जवाब नहीं मिल सका। फिर से कोशिश करें।',
  },
  http_error: {
    en: 'The service is temporarily unavailable. Try again in a moment.',
    hi: 'सेवा अभी उपलब्ध नहीं है। थोड़ी देर बाद फिर कोशिश करें।',
  },
} satisfies Record<string, Record<UiLanguage, string>>

export function chatErrorMessage(code: string, uiLanguage: UiLanguage) {
  const key = Object.hasOwn(messages, code) ? code as keyof typeof messages : 'http_error'
  return messages[key][uiLanguage]
}

async function apiRequest<T>(path: string, options: RequestInit): Promise<T> {
  const response = await fetch(`/api/v1/${path}`, options)
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const code = body?.detail?.code
    throw new ChatApiError(typeof code === 'string' ? code : 'http_error')
  }
  return response.json() as Promise<T>
}

export async function getAvailability(signal: AbortSignal) {
  const health = await apiRequest<HealthResponse>('health', { signal, cache: 'no-store' })
  return health.services.ai
}

export function askQuestion(
  message: string,
  language: ConversationLanguage,
  conversationId: string | undefined,
  history: ChatContext[],
  signal: AbortSignal,
) {
  return apiRequest<ChatResponse>('chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, conversation_language: language, conversation_id: conversationId, history }),
    signal,
  })
}
