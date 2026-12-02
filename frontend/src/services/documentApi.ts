import type { DocumentMetadataDto } from '../types'
import { documentStore } from '../store/documentStore'
import { api } from './api'

function assertOwnedDocument(id: string): void {
  if (!documentStore.getState().documents.some((document) => document.id === id)) {
    throw new Error('Document is not in the current user document list.')
  }
}

export const documentApi = {
  async getMine(): Promise<DocumentMetadataDto[]> {
    return api.get('/documents/user')
  },
  async getAll(): Promise<DocumentMetadataDto[]> {
    return api.get('/documents')
  },
  async getById(id: string): Promise<DocumentMetadataDto> {
    assertOwnedDocument(id)
    return api.get(`/documents/${encodeURIComponent(id)}`)
  },
  async upload(file: File, onProgress?: (progress: number) => void): Promise<unknown> {
    const body = new FormData()
    body.append('file', file)
    return api.post('/documents/upload', body, {
      onUploadProgress: (event) => {
        if (event.total) onProgress?.(Math.round((event.loaded / event.total) * 100))
      },
    })
  },
  async uploadMultiple(files: File[], onProgress?: (progress: number) => void): Promise<unknown[]> {
    const body = new FormData()
    files.forEach((file) => body.append('files', file))
    return api.post('/documents/upload-multiple', body, {
      onUploadProgress: (event) => {
        if (event.total) onProgress?.(Math.round((event.loaded / event.total) * 100))
      },
    })
  },
  async remove(id: string): Promise<void> {
    assertOwnedDocument(id)
    await api.delete(`/documents/${encodeURIComponent(id)}`)
  },
}
