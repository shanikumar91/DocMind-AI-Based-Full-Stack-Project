import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bot, Box, Check, CheckCircle2, ChevronRight, Copy, Download, FileText, FolderOpen,
  Layers3, LogOut, MessageSquare, MoreHorizontal, Search, Send, Sparkles,
  Menu, Square, Sun, Trash2, UploadCloud, UserRound, X, Zap,
} from 'lucide-react'
import clsx from 'clsx'
import toast, { Toaster } from 'react-hot-toast'
import ReactMarkdown from 'react-markdown'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { authStore } from './store/authStore'
import { conversationStore } from './store/conversationStore'
import { documentStore } from './store/documentStore'
import { chatApi, streamChat } from './services/chatApi'
import { documentApi } from './services/documentApi'
import { getBackendOrigin } from './services/api'
import ProtectedRoute from './components/ProtectedRoute'
import ChatsPanel from './components/ChatsPanel'
import Login from './pages/Login'
import Register from './pages/Register'
const templates = [
  { icon: '📄', title: 'Summarize Key Points', prompt: 'Summarize the key points and executive highlights of these documents.' },
  { icon: '❓', title: 'Interview / Q&A Insights', prompt: 'What are the most critical questions and answers covered in these documents?' },
  { icon: '📝', title: 'Action Items & Deadlines', prompt: 'List all actionable takeaways, deadlines, and responsibilities mentioned.' },
  { icon: '🔍', title: 'Technical Concepts', prompt: 'Explain the main technical concepts and architecture described in these documents.' },
]

const formatSize = (bytes = 0) => bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
const formatDate = (date) => date ? new Date(date).toLocaleDateString() : '—'
const formatTime = (date) => date ? new Date(date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''
const formatDuration = (milliseconds) => milliseconds == null ? '—' : milliseconds < 1000 ? `${milliseconds} ms` : `${(milliseconds / 1000).toFixed(2)} s`
const statusClass = (status) => ({ INDEXED: 'success', FAILED: 'danger', PROCESSING: 'processing', UPLOADING: 'processing' }[status] || 'muted')

function App() {
  return <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <AnimatedRoutes />
      <Toaster position="top-right" toastOptions={{ style: { background: '#111b30', color: '#e7efff', border: '1px solid #293750' } }} />
    </BrowserRouter>
  </MotionConfig>
}

function AnimatedRoutes() {
  const location = useLocation()
  return <AnimatePresence mode="wait" initial={false}>
    <motion.div className="route-screen" key={location.pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
      <Routes location={location}>
        <Route element={<PublicRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route path="/*" element={<Workspace />} />
        </Route>
      </Routes>
    </motion.div>
  </AnimatePresence>
}

function PublicRoute() {
  const isAuthenticated = authStore((state) => Boolean(state.user && state.token))
  return isAuthenticated ? <Navigate to="/" replace /> : <Outlet />
}

function Workspace() {
  const user = authStore((state) => state.user)
  const logout = authStore((state) => state.logout)
  const documents = documentStore((state) => state.documents)
  const documentsLoading = documentStore((state) => state.isLoading)
  const selectedId = documentStore((state) => state.selectedDocumentId)
  const setSelectedId = documentStore((state) => state.selectDocument)
  const loadDocuments = documentStore((state) => state.loadDocuments)
  const sidebarOpen = documentStore((state) => state.sidebarOpen)
  const setSidebarOpen = documentStore((state) => state.setSidebarOpen)
  const activeTab = documentStore((state) => state.activeTab)
  const setActiveTab = documentStore((state) => state.setActiveTab)
  const chats = conversationStore((state) => state.chats)
  const activeConversationId = conversationStore((state) => state.activeConversationId)
  const messagesByConversation = conversationStore((state) => state.messagesByConversation)
  const messages = activeConversationId ? messagesByConversation[activeConversationId] || [] : []
  const stream = conversationStore((state) => state.streamMode)
  const [filter, setFilter] = useState('')
  const [question, setQuestion] = useState('')
  const [loadingChat, setLoadingChat] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [details, setDetails] = useState(null)
  const [notice, setNotice] = useState('')
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const abortController = useRef(null)
  const conversationEnd = useRef(null)
  const navigate = useNavigate()

  useEffect(() => {
    loadDocuments().catch((error) => setNotice(`Unable to load documents: ${error.message}`))
    conversationStore.getState().loadChats().catch((error) => toast.error(error.message))
  }, [loadDocuments, user?.id])
  useEffect(() => {
    if (window.matchMedia('(max-width: 900px)').matches) setSidebarOpen(false)
  }, [setSidebarOpen])
  useEffect(() => { const handler = (event) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setSearchOpen(true) } }; window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler) }, [])
  useEffect(() => { conversationEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages, loadingChat])
  useEffect(() => () => abortController.current?.abort(), [])

  const selected = documents.find((document) => document.id === selectedId)
  const visibleDocuments = useMemo(() => documents.filter((document) => document.filename.toLowerCase().includes(filter.toLowerCase())), [documents, filter])
  const closeMobileSidebar = () => {
    if (window.matchMedia('(max-width: 900px)').matches) setSidebarOpen(false)
  }

  const deleteDocument = async (document) => {
    if (!window.confirm(`Delete "${document.filename}" and its indexed vector chunks? This cannot be undone.`)) return
    try {
      await documentStore.getState().removeDocument(document)
      if (details?.id === document.id) setDetails(null)
      toast.success(`Deleted ${document.filename}.`)
    } catch (error) {
      setNotice(`Could not delete ${document.filename}: ${error.message}`)
    }
  }

  const sendQuestion = async (text = question) => {
    const trimmed = text.trim()
    if (!trimmed || loadingChat) return
    const startedAt = performance.now()
    let conversationId = activeConversationId
    setQuestion('')
    setLoadingChat(true)
    let assistantId = null
    let streamedText = ''
    try {
      if (!conversationId) conversationId = await conversationStore.getState().newChat()
      const userMessage = { id: crypto.randomUUID(), messageType: 'USER', content: trimmed, createdAt: new Date().toISOString() }
      const body = { question: trimmed, conversationId, ...(selectedId ? { documentId: selectedId } : {}), topK: 5 }
      await conversationStore.getState().appendMessage(conversationId, userMessage)
      if (stream) {
        abortController.current = new AbortController()
        assistantId = crypto.randomUUID()
        await conversationStore.getState().appendMessage(conversationId, {
          id: assistantId, messageType: 'ASSISTANT', content: '', citations: [], streaming: true,
          requestTimeMs: null, responseTimeMs: null, createdAt: new Date().toISOString(),
        })
        await streamChat(body, abortController.current.signal, (chunk) => {
          streamedText += chunk
          conversationStore.getState().updateMessage(conversationId, assistantId, {
            content: streamedText,
            requestTimeMs: streamedText.length ? Math.round(performance.now() - startedAt) : null,
          }, false)
        })
        await conversationStore.getState().updateMessage(conversationId, assistantId, {
          streaming: false, responseTimeMs: Math.round(performance.now() - startedAt),
        })
      } else {
        const answer = await chatApi.query(body)
        const returnedId = answer.conversationId || conversationId
        if (returnedId !== conversationId) {
          await conversationStore.getState().adoptConversationId(conversationId, returnedId)
          conversationId = returnedId
        }
        await conversationStore.getState().appendMessage(conversationId, {
          id: crypto.randomUUID(), messageType: 'ASSISTANT', content: answer.answer, citations: answer.citations || [],
          requestTimeMs: Math.round(performance.now() - startedAt), responseTimeMs: answer.responseTimeMs,
          createdAt: new Date().toISOString(),
        })
      }
    } catch (error) {
      if (error.name === 'AbortError') {
        if (assistantId) await conversationStore.getState().updateMessage(conversationId, assistantId, {
          streaming: false, responseTimeMs: Math.round(performance.now() - startedAt),
        })
      } else {
        if (conversationId) {
          await conversationStore.getState().appendMessage(conversationId, {
            id: crypto.randomUUID(), messageType: 'SYSTEM', error: true, content: error.message,
            createdAt: new Date().toISOString(),
          }).catch((saveError) => toast.error(saveError.message || 'Unable to save the error message.'))
        }
        toast.error(error.message || 'Unable to send your message.')
      }
    } finally { abortController.current = null; setLoadingChat(false) }
  }

  const stopStreaming = () => abortController.current?.abort()
  const activeChat = chats.find((chat) => chat.id === activeConversationId)
  const initials = user?.username?.slice(0, 2).toUpperCase() || 'U'

  return <div className="app-shell">
    <header className="topbar">
      <button className="mobile-sidebar-toggle sidebar-toggle" aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'} aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(!sidebarOpen)}><Menu size={21} /></button>
      <div className="brand"><div className="brand-mark"><FolderOpen size={28} /></div><div><div className="brand-title">DocMind <span><Sparkles size={16} /> AI RAG</span></div><p>Spring AI • PostgreSQL pgvector • Ollama</p></div></div>
      <button className="scope-pill" onClick={() => { setSelectedId(null); closeMobileSidebar() }}><span className="dot" /> Scope: <strong>{selected ? selected.filename : `All Documents (${documents.length})`}</strong></button>
      <div className="top-actions"><button className="search-trigger" aria-label="Search document chunks" onClick={() => setSearchOpen(true)}><Search size={20} /> Search Chunks <kbd>⌘ K</kbd></button><a href={`${getBackendOrigin()}/swagger-ui/index.html`} target="_blank" rel="noreferrer">Swagger API ↗</a><button className="sun" aria-label="Appearance settings (coming soon)" disabled><Sun size={22} /></button>
        <div className="user-menu-wrap"><button className="user-menu-trigger" aria-label={`Account: ${user?.username}, ${user?.role}`} onClick={() => setUserMenuOpen((open) => !open)} aria-expanded={userMenuOpen}><span className="user-initials">{initials}</span><span className="user-summary"><strong>{user?.username}</strong><small className="role-badge">{user?.role}</small></span><UserRound size={17} /></button>
          {userMenuOpen && <div className="user-menu"><div><strong>{user?.username}</strong><span className="role-badge">{user?.role}</span></div><button onClick={() => { logout(); navigate('/login', { replace: true }) }}><LogOut size={16} /> Log out</button></div>}
        </div>
      </div>
    </header>
    <AnimatePresence>{sidebarOpen && <motion.button className="sidebar-backdrop" aria-label="Close sidebar" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onClick={() => setSidebarOpen(false)} />}</AnimatePresence>
    <aside className={clsx('sidebar', sidebarOpen && 'mobile-open')}>
      <div className="side-title"><Box size={26} /><div><h2>Knowledge Base</h2><p>Indexed vector documents</p></div></div>
      <div className="sidebar-tabs" role="tablist" aria-label="Workspace panels"><button role="tab" aria-selected={activeTab === 'documents'} className={clsx(activeTab === 'documents' && 'active')} onClick={() => setActiveTab('documents')}><FileText size={16} /> Documents</button><button role="tab" aria-selected={activeTab === 'chats'} className={clsx(activeTab === 'chats' && 'active')} onClick={() => setActiveTab('chats')}><MessageSquare size={16} /> Chats</button></div>
      {activeTab === 'documents' ? <>
        <button className="upload-zone" onClick={() => { setUploadOpen(true); closeMobileSidebar() }}><UploadCloud size={34} /><strong><span>Upload document</span> or drag here</strong><small>PDF, Word, Markdown, TXT, CSV (max 25MB)</small></button>
        <button className={`all-docs ${!selectedId ? 'active' : ''}`} onClick={() => { setSelectedId(null); closeMobileSidebar() }}><FileText size={22} /><div><strong>All Documents</strong><span>Search across complete corpus</span></div><b>{documents.length}</b></button>
        <label className="filter"><Search size={18} /><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter files…" /></label>
        <div className="documents-label"><span>DOCUMENTS ({visibleDocuments.length})</span><span>STATUS</span></div>
        <div className="document-list">
          {documentsLoading ? <DocumentSkeleton /> : visibleDocuments.map((document) => <div className={`doc-card ${selectedId === document.id ? 'selected' : ''}`} key={document.id} role="group" aria-label={document.filename}>
            <button type="button" className="doc-select" aria-pressed={selectedId === document.id} onClick={() => { setSelectedId(document.id); closeMobileSidebar() }}><FileText size={21} /><div className="doc-info"><strong title={document.filename}>{document.filename}</strong><span>{formatSize(document.fileSize)} • {document.totalPages || 0}p</span><div><span><Layers3 size={15} /> {document.totalChunks || 0} chunks</span><em className={statusClass(document.status)}><CheckCircle2 size={15} /> {document.status}</em></div></div></button>
            <button className="sidebar-details" aria-label={`View ${document.filename} details`} title="View details" onClick={() => setDetails(document)}><MoreHorizontal size={18} /></button><button className="sidebar-delete" aria-label={`Delete ${document.filename}`} title="Delete document" onClick={() => deleteDocument(document)}><Trash2 size={17} /></button>
          </div>)}
          {!documentsLoading && !visibleDocuments.length && <div className="documents-empty"><FileText size={24} /><strong>{documents.length ? 'No matching documents' : 'No documents yet'}</strong><span>{documents.length ? 'Try another filename.' : 'Upload a document to start asking questions.'}</span></div>}
        </div>
      </> : <ChatsPanel />}
    </aside>
    <main className="workspace">
      <div className="context-bar"><span><i className="dot green" /> {selected ? 'Context:' : 'Chat:'}<strong>{selected ? selected.filename : activeChat?.title || 'New chat'}</strong></span><div><div className="response-mode" role="group" aria-label="Response mode"><span>Response mode</span><button type="button" className={!stream ? 'active' : ''} aria-pressed={!stream} disabled={loadingChat} onClick={() => conversationStore.getState().setStreamMode(false)}>Normal</button><button type="button" className={stream ? 'active' : ''} aria-pressed={stream} disabled={loadingChat} onClick={() => conversationStore.getState().setStreamMode(true)}>Streaming</button></div><button onClick={() => activeConversationId && conversationStore.getState().clearMessages(activeConversationId).catch((error) => toast.error(error.message))}>Clear</button></div></div>
      {notice && <div className="notice" role="status">{notice}<button aria-label="Dismiss notification" onClick={() => setNotice('')}><X size={16} /></button></div>}
      <section className={`conversation ${messages.length ? 'has-messages' : ''}`}>
        {messages.length === 0 ? <Welcome onTemplate={sendQuestion} /> : <AnimatePresence initial={false}>{messages.map((message) => <Message key={message.id} message={message} />)}</AnimatePresence>}
        {loadingChat && !messages.at(-1)?.streaming && <div className="typing"><span className="thinking-orb"><Sparkles size={14} /></span><span>Searching your knowledge base <i /><i /><i /></span></div>}
        <div ref={conversationEnd} />
      </section>
      <Composer question={question} setQuestion={setQuestion} onSend={sendQuestion} onStop={stopStreaming} disabled={loadingChat} selected={selected} stream={stream} />
    </main>
    {uploadOpen && <UploadModal onClose={() => setUploadOpen(false)} onDone={() => { setUploadOpen(false); loadDocuments() }} />}
    {searchOpen && <SearchModal documentId={selectedId} onClose={() => setSearchOpen(false)} onInspect={(document) => { const found = documents.find((item) => item.id === document); if (found) setDetails(found) }} />}
    {details && <DetailsModal document={details} onClose={() => setDetails(null)} onChat={() => { setSelectedId(details.id); setDetails(null) }} onDelete={() => deleteDocument(details)} />}
  </div>
}

function Welcome({ onTemplate }) { return <div className="welcome"><div className="hero-icon"><Sparkles size={44} /></div><h1>DocMind AI Document Assistant</h1><p>Upload PDF reports, Word files, or notes and chat naturally with grounded facts, source citations, and page numbers.</p><div className="templates">{templates.map((template) => <button key={template.title} onClick={() => onTemplate(template.prompt)}><span>{template.icon}</span><strong>{template.title}</strong><p>{template.prompt}</p><ChevronRight size={19} /></button>)}</div></div> }
function DocumentSkeleton() { return <div className="document-skeleton-list" role="status" aria-label="Loading documents" aria-busy="true">{[0, 1, 2].map((item) => <div className="document-skeleton" key={item}><i /><span><b /><small /></span></div>)}</div> }
function Message({ message }) { const [copied, setCopied] = useState(false); const isUser = message.messageType === 'USER'; const role = isUser ? 'user' : 'assistant'; const copy = async () => { await navigator.clipboard.writeText(message.content); setCopied(true); setTimeout(() => setCopied(false), 1600) }; return <motion.article initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={{ duration: 0.18 }} className={`message ${role} ${message.error ? 'error' : ''}`}><div className="avatar">{isUser ? 'You' : <Bot size={21} />}</div><div className="message-body"><div className="message-meta"><span>{isUser ? 'You' : 'DocMind'}</span><time dateTime={new Date(message.createdAt).toISOString()}>{formatTime(message.createdAt)}</time>{!isUser && !message.streaming && message.content && <button aria-label="Copy response" onClick={copy} title="Copy response">{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? 'Copied' : 'Copy'}</button>}</div>{message.content ? isUser ? <p>{message.content}</p> : <div className="markdown-answer"><ReactMarkdown>{message.content}</ReactMarkdown></div> : <p><span className="streaming-cursor">Thinking</span></p>}{message.streaming && <div className="stream-status"><Zap size={14} /> Streaming response</div>}{!isUser && (message.requestTimeMs != null || message.responseTimeMs != null) && <div className="timings"><span>Request <b>{formatDuration(message.requestTimeMs)}</b></span>{message.responseTimeMs != null && <span>Response <b>{formatDuration(message.responseTimeMs)}</b></span>}</div>}{message.citations?.length > 0 && <div className="citations">{message.citations.slice(0, 5).map((citation, index) => <span key={index}><FileText size={14} /> {citation.fileName}{citation.pageNumber ? ` · p.${citation.pageNumber}` : ''}</span>)}</div>}</div></motion.article> }
function Composer({ question, setQuestion, onSend, onStop, disabled, selected, stream }) { const textarea = useRef(null); const submit = () => onSend(); return <div className="composer"><div className="composer-top"><span><FileText size={14} /> {selected ? selected.filename : 'All uploaded documents'}</span><span className={stream ? 'live' : ''}><i /> {stream ? 'Live streaming' : 'Standard response'}</span></div><div className="composer-input"><textarea ref={textarea} aria-label="Ask about your documents" value={question} disabled={disabled} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); submit() } }} placeholder="Ask a question about your documents…" rows="1" />{disabled ? <button className="stop" aria-label="Stop generating" onClick={onStop} title="Stop generating"><Square size={17} /> Stop</button> : <button className="send" aria-label="Send message" disabled={!question.trim()} onClick={submit}><Send size={21} /></button>}</div><p>Press <kbd>Enter</kbd> to send, <kbd>Shift+Enter</kbd> for newline <span><Zap size={16} /> Grounded RAG</span></p></div> }

function UploadModal({ onClose, onDone }) { const [files, setFiles] = useState([]); const [progress, setProgress] = useState({}); const [dragging, setDragging] = useState(false); const input = useRef(null)
  const choose = (list) => setFiles(Array.from(list).filter((file) => file.size <= 25 * 1024 * 1024))
  const upload = async () => { let failed = false; for (const file of files) { setProgress((old) => ({ ...old, [file.name]: 5 })); try { await documentApi.upload(file, (value) => setProgress((old) => ({ ...old, [file.name]: value }))); setProgress((old) => ({ ...old, [file.name]: 100 })) } catch (error) { failed = true; setProgress((old) => ({ ...old, [file.name]: 'error' })); toast.error(`${file.name}: ${error.message}`) } } if (!failed) onDone() }
  return <Modal onClose={onClose}><div className="modal-head"><div><UploadCloud /><h2>Upload documents</h2></div><button aria-label="Close upload dialog" onClick={onClose}><X /></button></div><div className={`drop-area ${dragging ? 'dragging' : ''}`} role="button" tabIndex={0} aria-label="Choose documents to upload or drop files here" onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); input.current?.click() } }} onDragOver={(event) => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); choose(event.dataTransfer.files) }} onClick={() => input.current?.click()}><UploadCloud size={42} /><h3>Drop files here or browse</h3><p>Upload one or more PDFs, Word documents, markdown, text, or CSV files.</p><input ref={input} type="file" aria-label="Choose documents" multiple accept=".pdf,.doc,.docx,.md,.txt,.csv" onChange={(event) => choose(event.target.files)} /></div>{files.length > 0 && <div className="upload-files">{files.map((file) => <div key={file.name}><FileText /><span><strong>{file.name}</strong><small>{formatSize(file.size)}</small></span>{progress[file.name] === 'error' ? <em>Failed</em> : progress[file.name] ? <div className="progress"><i style={{ width: `${progress[file.name]}%` }} /></div> : <button aria-label={`Remove ${file.name}`} onClick={() => setFiles((all) => all.filter((item) => item !== file))}><X size={17} /></button>}</div>)}</div>}<div className="modal-footer"><button className="secondary" onClick={onClose}>Cancel</button><button className="primary" onClick={upload} disabled={!files.length}>Upload & Index {files.length ? `(${files.length})` : ''}</button></div></Modal> }

function SearchModal({ documentId, onClose, onInspect }) { const [query, setQuery] = useState(''); const [results, setResults] = useState([]); const [loading, setLoading] = useState(false)
  const search = async (event) => { event?.preventDefault(); if (!query.trim()) return; setLoading(true); try { const data = await chatApi.similarity(query, documentId || undefined, 8); setResults(data.matches || []) } catch (error) { toast.error(error.message || 'Search failed.') } finally { setLoading(false) } }
  return <Modal onClose={onClose} wide><div className="modal-head"><div><Search /><h2>Semantic Vector Similarity Search</h2></div><button aria-label="Close search dialog" onClick={onClose}><X /></button></div><form className="semantic-input" onSubmit={search}><Search size={22} /><input aria-label="Search document content" autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search concepts, clauses, or facts across vector chunks…" /><button className="primary" disabled={!query || loading}>{loading ? 'Searching…' : 'Search'}</button></form><div className="search-results">{!results.length && !loading && <div className="empty-search"><Sparkles size={38} />Type a search term above to inspect matching vector chunks.</div>}{results.map((result, index) => <article key={index}><div><strong>{result.fileName}</strong><span>Chunk #{result.chunkIndex ?? '—'} {result.pageNumber ? `• Page ${result.pageNumber}` : ''}</span></div><p>{result.snippet}</p><footer><span>{result.similarityScore != null ? `${Math.round(result.similarityScore * 100)}% match` : 'Semantic match'}</span>{result.documentId && <button onClick={() => onInspect(result.documentId)}>View document</button>}</footer></article>)}</div></Modal> }

function DetailsModal({ document, onClose, onChat, onDelete }) { const [chunks, setChunks] = useState([]); const [loading, setLoading] = useState(true)
  useEffect(() => { chatApi.similarity('overview summary content', document.id, 10).then((data) => setChunks(data.matches || [])).catch((error) => toast.error(error.message || 'Unable to load document chunks.')).finally(() => setLoading(false)) }, [document.id])
  return <Modal onClose={onClose} wide><div className="modal-head document-head"><div><div className="file-icon"><FileText /></div><div><h2>{document.filename}</h2><p>{document.id?.slice(0, 13)}… <span>•</span> <em className={statusClass(document.status)}><CheckCircle2 size={15} /> {document.status}</em></p></div></div><button aria-label="Close document details" onClick={onClose}><X /></button></div><div className="stats"><Stat icon={<Box />} label="File Size" value={formatSize(document.fileSize)} /><Stat icon={<Layers3 />} label="Vector Chunks" value={`${document.totalChunks || 0} Chunks`} /><Stat icon={<FileText />} label="Total Pages" value={`${document.totalPages || 0} Pages`} /><Stat icon={<Download />} label="Uploaded" value={formatDate(document.createdAt)} /></div><div className="chunk-title"><span>INDEXED VECTOR CHUNKS</span><span>{loading ? 'RETRIEVING…' : `${chunks.length} RETRIEVED CHUNKS`}</span></div><div className="chunks">{chunks.length ? chunks.map((chunk, index) => <article key={index}><strong>Chunk #{chunk.chunkIndex ?? index}</strong><p>{chunk.snippet}</p></article>) : !loading && <div className="no-chunks">No preview chunks were returned. Use Search Chunks to run a specific semantic query.</div>}</div><div className="modal-footer details-footer"><button className="delete" onClick={onDelete}><Trash2 size={19} /> Delete Document</button><div><button className="secondary" onClick={onClose}>Close</button><button className="primary" onClick={onChat}><MessageSquare size={19} /> Chat with Document</button></div></div></Modal> }
function Stat({ icon, label, value }) { return <div className="stat"><span>{icon}</span><p>{label}</p><strong>{value}</strong></div> }
function Modal({ children, onClose, wide = false }) {
  const modalRef = useRef(null)
  useEffect(() => {
    modalRef.current?.focus()
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])
  return <div className="backdrop" onMouseDown={onClose}><section ref={modalRef} className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label="DocMind dialog" tabIndex={-1} onMouseDown={(event) => event.stopPropagation()}>{children}</section></div>
}

export default App
