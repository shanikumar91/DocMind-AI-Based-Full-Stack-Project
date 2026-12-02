import { create } from 'zustand'
import { conversationApi } from '../services/conversationApi'
import { authStore } from './authStore'
import type { ConversationDto, ConversationMessageDto } from '../types'

interface ConversationState {
  chats: ConversationDto[]
  activeConversationId: string | null
  messagesByConversation: Record<string, ConversationMessageDto[]>
  streamMode: boolean
  isLoading: boolean
  loadChats: () => Promise<void>
  newChat: () => Promise<string>
  selectChat: (id: string) => Promise<void>
  deleteChat: (id: string) => Promise<void>
  renameChat: (id: string, title: string) => Promise<void>
  appendMessage: (id: string, message: ConversationMessageDto) => Promise<void>
  updateMessage: (id: string, messageId: string, updates: Partial<ConversationMessageDto>, persist?: boolean) => Promise<void>
  clearMessages: (id: string) => Promise<void>
  adoptConversationId: (fromId: string, toId: string) => Promise<void>
  setStreamMode: (stream: boolean) => void
}

const initialState = {
  chats: [] as ConversationDto[],
  activeConversationId: null as string | null,
  messagesByConversation: {} as Record<string, ConversationMessageDto[]>,
  streamMode: true,
  isLoading: false,
}

export const conversationStore = create<ConversationState>((set, get) => ({
  ...initialState,
  async loadChats() {
    set({ isLoading: true })
    try {
      const chats = await conversationApi.list()
      const savedActive = await conversationApi.getActive()
      const activeConversationId = chats.some((chat) => chat.id === savedActive) ? savedActive : null
      const messagesByConversation = { ...get().messagesByConversation }
      if (activeConversationId) messagesByConversation[activeConversationId] = await conversationApi.getMessages(activeConversationId)
      const userId = authStore.getState().user?.id
      const modeKey = userId ? `docmind:${userId}:streamMode` : ''
      const savedMode = userId ? localStorage.getItem(modeKey) : null
      set({ chats, activeConversationId, messagesByConversation, streamMode: savedMode === null ? true : savedMode === 'true' })
    } finally {
      set({ isLoading: false })
    }
  },
  async newChat() {
    const id = crypto.randomUUID()
    const chat = await conversationApi.create(id)
    set((state) => ({
      chats: [chat, ...state.chats.filter((item) => item.id !== id)],
      activeConversationId: id,
      messagesByConversation: { ...state.messagesByConversation, [id]: [] },
    }))
    return id
  },
  async selectChat(id) {
    if (!get().chats.some((chat) => chat.id === id)) return
    const messages = await conversationApi.getMessages(id)
    await conversationApi.setActive(id)
    set((state) => ({ activeConversationId: id, messagesByConversation: { ...state.messagesByConversation, [id]: messages } }))
  },
  async deleteChat(id) {
    if (!get().chats.some((chat) => chat.id === id)) return
    await conversationApi.remove(id)
    const chats = get().chats.filter((chat) => chat.id !== id)
    const wasActive = get().activeConversationId === id
    const nextActive = wasActive ? chats[0]?.id ?? null : get().activeConversationId
    const messagesByConversation = { ...get().messagesByConversation }
    delete messagesByConversation[id]
    if (wasActive && nextActive) messagesByConversation[nextActive] = await conversationApi.getMessages(nextActive)
    await conversationApi.setActive(nextActive)
    set({ chats, activeConversationId: nextActive, messagesByConversation })
  },
  async renameChat(id, title) {
    const trimmed = title.trim()
    if (!trimmed) throw new Error('Chat title cannot be empty.')
    const chat = await conversationApi.renameTitle(id, trimmed.slice(0, 80))
    set((state) => ({ chats: state.chats.map((item) => item.id === id ? chat : item) }))
  },
  async appendMessage(id, message) {
    if (!get().chats.some((chat) => chat.id === id)) throw new Error('The selected conversation is no longer available.')
    const chat = await conversationApi.saveMessage(id, message)
    set((state) => {
      const messages = state.messagesByConversation[id] || []
      const index = messages.findIndex((item) => item.id === message.id)
      const updated = [...messages]
      if (index < 0) updated.push(message)
      else updated[index] = message
      return {
        chats: [chat, ...state.chats.filter((item) => item.id !== id)],
        messagesByConversation: { ...state.messagesByConversation, [id]: updated },
      }
    })
  },
  async updateMessage(id, messageId, updates, persist = true) {
    const messages = get().messagesByConversation[id] || []
    const current = messages.find((message) => message.id === messageId)
    if (!current) return
    const updated = { ...current, ...updates }
    if (persist) {
      const chat = await conversationApi.saveMessage(id, updated)
      set((state) => ({
        chats: [chat, ...state.chats.filter((item) => item.id !== id)],
        messagesByConversation: {
          ...state.messagesByConversation,
          [id]: (state.messagesByConversation[id] || []).map((item) => item.id === messageId ? updated : item),
        },
      }))
    } else {
      set((state) => ({
        messagesByConversation: {
          ...state.messagesByConversation,
          [id]: (state.messagesByConversation[id] || []).map((item) => item.id === messageId ? updated : item),
        },
      }))
    }
  },
  async clearMessages(id) {
    await conversationApi.clearMessages(id)
    set((state) => ({ messagesByConversation: { ...state.messagesByConversation, [id]: [] } }))
  },
  async adoptConversationId(fromId, toId) {
    if (fromId === toId || get().chats.some((chat) => chat.id === toId)) return
    await conversationApi.rename(fromId, toId)
    set((state) => {
      const messages = { ...state.messagesByConversation, [toId]: state.messagesByConversation[fromId] || [] }
      delete messages[fromId]
      return {
        chats: state.chats.map((chat) => chat.id === fromId ? { ...chat, id: toId } : chat),
        activeConversationId: state.activeConversationId === fromId ? toId : state.activeConversationId,
        messagesByConversation: messages,
      }
    })
  },
  setStreamMode(stream) {
    const userId = authStore.getState().user?.id
    if (userId) localStorage.setItem(`docmind:${userId}:streamMode`, String(stream))
    set({ streamMode: stream })
  },
}))

window.addEventListener('docmind:logout', () => conversationStore.setState(initialState))
