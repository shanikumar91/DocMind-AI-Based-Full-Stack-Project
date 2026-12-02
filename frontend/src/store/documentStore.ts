import { create } from 'zustand'
import { documentApi } from '../services/documentApi'
import type { DocumentMetadataDto } from '../types'

interface DocumentState {
  documents: DocumentMetadataDto[]
  selectedDocumentId: string | null
  activeTab: 'documents' | 'chats'
  sidebarOpen: boolean
  isLoading: boolean
  loadDocuments: () => Promise<void>
  selectDocument: (id: string | null) => void
  setActiveTab: (tab: 'documents' | 'chats') => void
  setSidebarOpen: (open: boolean) => void
  removeDocument: (document: DocumentMetadataDto) => Promise<void>
}

const initialState = {
  documents: [] as DocumentMetadataDto[],
  selectedDocumentId: null as string | null,
  activeTab: 'documents' as const,
  sidebarOpen: true,
  isLoading: false,
}

export const documentStore = create<DocumentState>((set, get) => ({
  ...initialState,
  async loadDocuments() {
    set({ isLoading: true })
    try {
      const documents = await documentApi.getMine()
      const selectedDocumentId = documents.some((item) => item.id === get().selectedDocumentId) ? get().selectedDocumentId : null
      set({ documents, selectedDocumentId })
    } finally {
      set({ isLoading: false })
    }
  },
  selectDocument(id) {
    set({ selectedDocumentId: id === null || get().documents.some((document) => document.id === id) ? id : null })
  },
  setActiveTab(activeTab) {
    set({ activeTab })
  },
  setSidebarOpen(sidebarOpen) {
    set({ sidebarOpen })
  },
  async removeDocument(document) {
    const ownedDocument = get().documents.find((item) => item.id === document.id)
    if (!ownedDocument) throw new Error('Document is not in the current user document list.')
    await documentApi.remove(ownedDocument.id)
    set((state) => ({
      documents: state.documents.filter((item) => item.id !== ownedDocument.id),
      selectedDocumentId: state.selectedDocumentId === ownedDocument.id ? null : state.selectedDocumentId,
    }))
  },
}))

window.addEventListener('docmind:logout', () => documentStore.setState(initialState))
