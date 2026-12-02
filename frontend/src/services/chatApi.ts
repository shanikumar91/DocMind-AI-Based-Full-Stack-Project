import type { CitationDto } from '../types'
import { authStore, getAccessToken } from '../store/authStore'
import { api, getApiBaseUrl } from './api'

export interface ChatRequest {
  question: string
  conversationId: string
  documentId?: string
  topK?: number
  minSimilarity?: number
}

export interface ChatResponse {
  answer: string
  conversationId: string
  citations: CitationDto[]
  responseTimeMs: number
}

export interface SimilarityResponse {
  query: string
  totalMatches: number
  matches: CitationDto[]
}

export const chatApi = {
  async query(body: ChatRequest): Promise<ChatResponse> {
    return api.post('/chat/query', body)
  },
  async similarity(query: string, documentId?: string, topK = 8): Promise<SimilarityResponse> {
    return api.post('/chat/search/similarity', { query, ...(documentId ? { documentId } : {}), topK })
  },
}

export async function streamChat(
  body: ChatRequest,
  signal: AbortSignal,
  onChunk: (chunk: string) => void,
): Promise<void> {
  const token = getAccessToken()
  if (!token) {
    throw new Error('Your sign-in token is missing. Please sign in again.')
  }
  const response = await fetch(`${getApiBaseUrl()}/chat/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
    signal,
  })
  if (!response.ok || !response.body) {
    if (response.status === 401) {
      const errorBody = await response.text().catch(() => '')
      console.error('Chat stream was rejected with HTTP 401.', errorBody)
      authStore.getState().logout()
      if (window.location.pathname !== '/login') window.location.assign('/login')
    }
    throw new Error(response.status === 401 ? 'Your session has expired. Please sign in again.' : 'Streaming response failed.')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  const isEventStream = response.headers.get('content-type')?.includes('text/event-stream') ?? false
  let buffer = ''

  const emitEvent = (event: string) => {
    const data = event.split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      // Keep everything after "data:" intact: a leading space can be a model token.
      .map((line) => line.slice(5))
      .join('\n')
    if (data && data !== '[DONE]') onChunk(data)
  }

  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    const text = decoder.decode(value, { stream: true })
    if (!text) continue
    if (!isEventStream) {
      onChunk(text)
      continue
    }

    buffer += text
    const events = buffer.split(/\r?\n\r?\n/)
    buffer = events.pop() || ''
    events.forEach(emitEvent)
  }
  const finalChunk = decoder.decode()
  if (!isEventStream) {
    if (finalChunk) onChunk(finalChunk)
  } else {
    buffer += finalChunk
    if (buffer) emitEvent(buffer)
  }
}
