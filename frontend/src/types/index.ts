export interface UserDto {
  id: string | number
  username: string
  email: string
  role: string
}

export interface LoginResponse {
  accessToken: string
  user: UserDto
}

export interface DocumentMetadataDto {
  id: string
  filename: string
  fileSize?: number
  totalPages?: number
  totalChunks?: number
  status?: string
  createdAt?: string
  [key: string]: unknown
}

export interface CitationDto {
  documentId: string
  fileName: string
  chunkIndex: number
  pageNumber?: number
  snippet: string
  similarityScore?: number
  metadata?: Record<string, unknown>
}

export interface ConversationDto {
  id: string
  title: string
  createdAt: string
  updatedAt: string
}

export interface ConversationMessageDto {
  id: string
  messageType: 'USER' | 'ASSISTANT' | 'SYSTEM'
  content: string
  createdAt: string
  citations?: CitationDto[]
  streaming?: boolean
  error?: boolean
  requestTimeMs?: number | null
  responseTimeMs?: number | null
}
