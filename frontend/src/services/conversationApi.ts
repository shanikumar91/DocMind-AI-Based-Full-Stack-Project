import type { ConversationDto, ConversationMessageDto } from '../types'
import { authStore } from '../store/authStore'

// TODO(backend): replace localStorage methods with real conversation endpoints.
const conversationsKey = (userId: string) => `docmind:${userId}:conversations`
const messagesKey = (userId: string, id: string) => `docmind:${userId}:messages:${id}`
const activeKey = (userId: string) => `docmind:${userId}:activeConversation`

function currentUserId(): string {
  const id = authStore.getState().user?.id
  if (!id) throw new Error('Sign in before accessing conversations.')
  return String(id)
}

function readJson<T>(key: string, fallback: T): T {
  const value = localStorage.getItem(key)
  return value === null ? fallback : JSON.parse(value) as T
}

function writeJson(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value))
}

export const conversationApi = {
  async list(): Promise<ConversationDto[]> {
    return readJson(conversationsKey(currentUserId()), [])
  },
  async getMessages(id: string): Promise<ConversationMessageDto[]> {
    return readJson(messagesKey(currentUserId(), id), [])
  },
  async remove(id: string): Promise<void> {
    const userId = currentUserId()
    writeJson(conversationsKey(userId), (await this.list()).filter((chat) => chat.id !== id))
    localStorage.removeItem(messagesKey(userId, id))
    if (localStorage.getItem(activeKey(userId)) === id) localStorage.removeItem(activeKey(userId))
  },
  async create(id: string, title = 'New chat'): Promise<ConversationDto> {
    const userId = currentUserId()
    const now = new Date().toISOString()
    const chat = { id, title, createdAt: now, updatedAt: now }
    writeJson(conversationsKey(userId), [chat, ...(await this.list()).filter((item) => item.id !== id)])
    writeJson(messagesKey(userId, id), [])
    writeJson(activeKey(userId), id)
    return chat
  },
  async saveMessage(id: string, message: ConversationMessageDto): Promise<ConversationDto> {
    const userId = currentUserId()
    const messages = await this.getMessages(id)
    const existing = messages.findIndex((item) => item.id === message.id)
    if (existing < 0) messages.push(message)
    else messages[existing] = message
    writeJson(messagesKey(userId, id), messages)

    const chats = await this.list()
    const chat = chats.find((item) => item.id === id)
    if (!chat) throw new Error('The selected conversation is no longer available.')
    chat.updatedAt = message.createdAt
    if (message.messageType === 'USER' && (chat.title === 'New chat' || !chat.title)) {
      chat.title = message.content.trim().slice(0, 52) || 'New chat'
    }
    writeJson(conversationsKey(userId), [chat, ...chats.filter((item) => item.id !== id)])
    return chat
  },
  async clearMessages(id: string): Promise<void> {
    writeJson(messagesKey(currentUserId(), id), [])
  },
  async renameTitle(id: string, title: string): Promise<ConversationDto> {
    const chats = await this.list()
    const chat = chats.find((item) => item.id === id)
    if (!chat) throw new Error('The selected conversation is no longer available.')
    chat.title = title
    chat.updatedAt = new Date().toISOString()
    writeJson(conversationsKey(currentUserId()), chats)
    return chat
  },
  async rename(fromId: string, toId: string): Promise<void> {
    const userId = currentUserId()
    const chats = await this.list()
    const chat = chats.find((item) => item.id === fromId)
    if (!chat) throw new Error('The selected conversation is no longer available.')
    chat.id = toId
    writeJson(conversationsKey(userId), [chat, ...chats.filter((item) => item.id !== fromId)])
    writeJson(messagesKey(userId, toId), await this.getMessages(fromId))
    localStorage.removeItem(messagesKey(userId, fromId))
    if (localStorage.getItem(activeKey(userId)) === fromId) writeJson(activeKey(userId), toId)
  },
  async setActive(id: string | null): Promise<void> {
    const userId = currentUserId()
    if (id) writeJson(activeKey(userId), id)
    else localStorage.removeItem(activeKey(userId))
  },
  async getActive(): Promise<string | null> {
    return localStorage.getItem(activeKey(currentUserId()))
  },
}
