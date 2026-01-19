// API Configuration
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// API Endpoints
export const API_ENDPOINTS = {
  chat: `${API_URL}/api/chat`,
  adminChat: `${API_URL}/api/admin/chat`,
  uploadImage: `${API_URL}/api/upload_img`,
  analyzeImage: `${API_URL}/api/analyze_plant`,
  uploadPdf: `${API_URL}/api/upload_pdf`,
  uploadXlsx: `${API_URL}/api/upload_xlsx`,
  documents: `${API_URL}/api/documents`,
  deleteDocument: (id) => `${API_URL}/api/documents/${id}`,
  kbReload: `${API_URL}/api/kb/reload`,
  health: `${API_URL}/health`,
};
