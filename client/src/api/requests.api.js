import { api } from './client.js'

export const createRequest = (data) => api.post('/requests', data)
export const fetchMyRequests = (signal) => api.get('/requests', { signal })
export const fetchRequest = (id, signal) => api.get(`/requests/${encodeURIComponent(id)}`, { signal })
