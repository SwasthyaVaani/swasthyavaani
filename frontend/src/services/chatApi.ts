export const HINDI_LOCALE = 'hi-IN'
export const QUESTION_LIMIT = 1200
export const HISTORY_LIMIT = 4

export interface ChatContext {
  question: string
  answer: string
}

interface ChatResponse extends ChatContext {
  language: typeof HINDI_LOCALE
  conversation_id: string
  safety_notice: string
  metadata: { source: 'ai' | 'safety'; model: string | null }
}

interface HealthResponse {
  status: 'ok'
  services: { ai: 'configured' | 'unconfigured' }
}

export class ChatApiError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message)
  }
}

async function apiRequest<T>(path: string, options: RequestInit): Promise<T> {
  const response = await fetch(`/api/v1/${path}`, options)
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const message = body?.detail?.message
    throw new ChatApiError(
      typeof body?.detail?.code === 'string' ? body.detail.code : 'http_error',
      typeof message === 'string' ? message : 'सेवा अभी उपलब्ध नहीं है। थोड़ी देर बाद फिर कोशिश करें।',
    )
  }
  return response.json() as Promise<T>
}

export async function getAvailability(signal: AbortSignal) {
  const health = await apiRequest<HealthResponse>('health', { signal, cache: 'no-store' })
  return health.services.ai
}

export function askQuestion(
  message: string,
  conversationId: string | undefined,
  history: ChatContext[],
  signal: AbortSignal,
) {
  return apiRequest<ChatResponse>('chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, language: HINDI_LOCALE, conversation_id: conversationId, history }),
    signal,
  })
}
