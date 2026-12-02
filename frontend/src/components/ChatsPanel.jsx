import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Edit2, MessageSquare, Plus, Search, Trash2, X } from 'lucide-react'
import clsx from 'clsx'
import toast from 'react-hot-toast'
import { conversationStore } from '../store/conversationStore'
import { documentStore } from '../store/documentStore'

function dayGroup(value) {
  const date = new Date(value)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  if (sameDay(date, today)) return 'Today'
  if (sameDay(date, yesterday)) return 'Yesterday'
  return 'Earlier'
}

function relativeTime(value) {
  const elapsed = Math.max(0, Date.now() - new Date(value).getTime())
  const minutes = Math.floor(elapsed / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

function ChatSkeleton() {
  return <div className="chat-skeleton-list" role="status" aria-label="Loading conversations" aria-busy="true">
    {[0, 1, 2].map((item) => <div className="chat-skeleton" key={item}><i /><span><b /><small /></span></div>)}
  </div>
}

export default function ChatsPanel() {
  const chats = conversationStore((state) => state.chats)
  const activeId = conversationStore((state) => state.activeConversationId)
  const isLoading = conversationStore((state) => state.isLoading)
  const newChat = conversationStore((state) => state.newChat)
  const selectChat = conversationStore((state) => state.selectChat)
  const deleteChat = conversationStore((state) => state.deleteChat)
  const renameChat = conversationStore((state) => state.renameChat)
  const [filter, setFilter] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [titleDraft, setTitleDraft] = useState('')

  const filteredChats = useMemo(() => chats.filter((chat) => chat.title.toLowerCase().includes(filter.toLowerCase())), [chats, filter])
  const groups = ['Today', 'Yesterday', 'Earlier'].map((label) => ({
    label,
    chats: filteredChats.filter((chat) => dayGroup(chat.updatedAt) === label),
  })).filter((group) => group.chats.length)

  const startChat = async () => {
    try {
      await newChat()
      if (window.matchMedia('(max-width: 900px)').matches) documentStore.getState().setSidebarOpen(false)
    } catch (error) { toast.error(error.message || 'Could not start a new chat.') }
  }
  const openChat = async (id) => {
    try {
      await selectChat(id)
      if (window.matchMedia('(max-width: 900px)').matches) documentStore.getState().setSidebarOpen(false)
    } catch (error) { toast.error(error.message || 'Could not open this chat.') }
  }
  const remove = async (event, chat) => {
    event.stopPropagation()
    if (!window.confirm(`Delete "${chat.title}"? This cannot be undone.`)) return
    try { await deleteChat(chat.id) } catch (error) { toast.error(error.message || 'Could not delete this chat.') }
  }
  const beginRename = (chat) => {
    setEditingId(chat.id)
    setTitleDraft(chat.title)
  }
  const commitRename = async (chat) => {
    try {
      await renameChat(chat.id, titleDraft)
      setEditingId(null)
    } catch (error) {
      toast.error(error.message || 'Could not rename this chat.')
    }
  }

  return <section className="chats-panel">
    <button className="new-chat" onClick={startChat}><Plus size={18} /> New chat</button>
    {chats.length > 4 && <label className="chat-filter"><Search size={16} /><input aria-label="Search chats" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Search chats…" /></label>}
    <div className="documents-label"><span>YOUR CHATS ({filteredChats.length})</span></div>
    {isLoading ? <ChatSkeleton /> : <div className="chat-list">
      <AnimatePresence initial={false}>
        {groups.map((group) => <motion.div key={group.label} layout className="chat-group">
          <h3>{group.label}</h3>
          {group.chats.map((chat) => <motion.div
            layout
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.18 }}
            className={clsx('chat-card', activeId === chat.id && 'active')}
            key={chat.id}
            role="group"
            aria-label={chat.title}
          >
            {editingId === chat.id ? <input
              className="chat-rename-input"
              aria-label="Chat title"
              autoFocus
              maxLength={80}
              value={titleDraft}
              onChange={(event) => setTitleDraft(event.target.value)}
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => {
                event.stopPropagation()
                if (event.key === 'Enter') commitRename(chat)
                if (event.key === 'Escape') setEditingId(null)
              }}
            /> : <button
              type="button"
              className="chat-select"
              aria-current={activeId === chat.id ? 'page' : undefined}
              onClick={() => openChat(chat.id)}
              onDoubleClick={() => beginRename(chat)}
            ><MessageSquare size={18} aria-hidden="true" /><span className="chat-card-copy"><strong title={chat.title}>{chat.title}</strong><small>{relativeTime(chat.updatedAt)}</small></span></button>}
            {editingId === chat.id ? <>
              <button type="button" className="chat-action" aria-label="Save chat title" onClick={(event) => { event.stopPropagation(); commitRename(chat) }}><Check size={15} /></button>
              <button type="button" className="chat-action" aria-label="Cancel renaming" onClick={(event) => { event.stopPropagation(); setEditingId(null) }}><X size={15} /></button>
            </> : <>
              <button type="button" className="chat-action chat-edit" aria-label={`Rename ${chat.title}`} title="Rename chat" onClick={(event) => { event.stopPropagation(); beginRename(chat) }}><Edit2 size={15} /></button>
              <button type="button" className="chat-action chat-delete" aria-label={`Delete ${chat.title}`} title="Delete chat" onClick={(event) => remove(event, chat)}><Trash2 size={16} /></button>
            </>}
          </motion.div>)}
        </motion.div>)}
      </AnimatePresence>
      {!chats.length && <div className="chats-empty"><MessageSquare size={24} /><strong>No chats yet</strong><span>Start a new chat to ask questions about your documents.</span></div>}
      {chats.length > 0 && !filteredChats.length && <p className="chats-empty">No chats match “{filter}”.</p>}
    </div>}
  </section>
}
