import { API } from '../context/AuthContext'

export const authAPI = {
  sendOTP: (email, purpose='verify') => API.post('/auth/send-otp', { email, purpose }),
  verifyOTP: (email, otp, purpose='verify') => API.post('/auth/verify-otp', { email, otp, purpose }),
  register: (data) => API.post('/auth/register', data),
  completeRegistration: (data) => API.post('/auth/complete-registration', data),
  forgotPassword: (email) => API.post('/auth/forgot-password', { email }),
  resetPassword: (data) => API.post('/auth/reset-password', data),
}

export const userAPI = {
  getProfile: () => API.get('/users/profile'),
  updateProfile: (data) => API.put('/users/profile', data),
  getSubjects: () => API.get('/users/subjects'),
  addSubject: (data) => API.post('/users/subjects', data),
  updateSubject: (id, data) => API.put(`/users/subjects/${id}`, data),
  deleteSubject: (id) => API.delete(`/users/subjects/${id}`),
  getSchedule: () => API.get('/users/schedule'),
  updateSchedule: (activities) => API.put('/users/schedule', { activities }),
  getTodayScheduleCompletions: () => API.get('/users/schedule/completions/today'),
  markScheduleTaskDone: (data) => API.post('/users/schedule/completions', data),
  clearScheduleTaskDone: (data) => API.delete('/users/schedule/completions', { data }),
  getPreferences: () => API.get('/users/preferences'),
  updatePreferences: (data) => API.put('/users/preferences', data),
}

export const sessionAPI = {
  start: (data) => API.post('/sessions/start', data),
  end: (id, data) => API.put(`/sessions/${id}/end`, data),
  getHistory: (page=1, limit=20) => API.get(`/sessions/history?page=${page}&limit=${limit}`),
  getToday: () => API.get('/sessions/today'),
  logTabSwitch: (id, data) => API.post(`/sessions/${id}/tab-switch`, data),
}

export const predictionAPI = {
  generate: () => API.post('/predictions/generate'),
  getLatest: () => API.get('/predictions/latest'),
  getHistory: (limit=30) => API.get(`/predictions/history?limit=${limit}`),
  simulate: (data) => API.post('/predictions/simulate', data),
  getSimulationPlan: () => API.get('/predictions/simulation-plan'),
  applySimulationPlan: (data) => API.post('/predictions/simulation-apply', data),
}

export const moodAPI = {
  log: (data) => API.post('/mood/log', data),
  getToday: () => API.get('/mood/today'),
  getHistory: (days=30) => API.get(`/mood/history?days=${days}`),
  getAnalytics: () => API.get('/mood/analytics'),
}

export const analyticsAPI = {
  getDashboard: () => API.get('/analytics/dashboard'),
  getPerformanceTrend: (days=30) => API.get(`/analytics/performance-trend?days=${days}`),
  getProductivityWindows: () => API.get('/analytics/productivity-windows'),
}

export const notifAPI = {
  getAll: (page=1) => API.get(`/notifications?page=${page}`),
  getUnreadCount: () => API.get('/notifications/unread-count'),
  markRead: (id) => API.put(`/notifications/${id}/read`),
  markAllRead: () => API.put('/notifications/read-all'),
  delete: (id) => API.delete(`/notifications/${id}`),
}

export const socialAPI = {
  log: (data) => API.post('/social/log', data),
  getToday: () => API.get('/social/today'),
  getAnalytics: (days=30) => API.get(`/social/analytics?days=${days}`),
}

export const revisionAPI = {
  getTopics: () => API.get('/revision/topics'),
  addTopic: (data) => API.post('/revision/topics', data),
  markRevised: (id) => API.put(`/revision/topics/${id}/revised`),
  getDueToday: () => API.get('/revision/due-today'),
  deleteTopic: (id) => API.delete(`/revision/topics/${id}`),
  getTasks: () => API.get('/revision/tasks'),
  addTask: (data) => API.post('/revision/tasks', data),
  checkoutTask: (id) => API.post(`/revision/tasks/${id}/checkout`),
  deleteTask: (id) => API.delete(`/revision/tasks/${id}`),
}

export const academicAPI = {
  getData: () => API.get('/academic/data'),
  getRiskAnalysis: () => API.get('/academic/risk-analysis'),
}

export const reportsAPI = {
  generate: () => API.post('/reports/generate'),
  getHistory: () => API.get('/reports/history'),
  getById: (id) => API.get(`/reports/${id}`),
}

export const monitoringAPI = {
  getStatus: () => API.get('/monitoring/status'),
  startRequest: (subject = 'General Study') => API.post('/monitoring/start-request', { subject }),
  stop: () => API.post('/monitoring/stop'),
  getRealtime: (minutes = 60) => API.get(`/monitoring/realtime?minutes=${minutes}`),
  deleteHistory: () => API.delete('/monitoring/history'),
  deleteTabSwitches: () => API.delete('/monitoring/history/tab-switches'),
  deleteWindowsHistory: () => API.delete('/monitoring/history/windows'),
  logBrowserEvent: (data) => API.post('/monitoring/events/browser', data),
  logWindowEvent: (data) => API.post('/monitoring/events/window', data),
  logTabSwitch: (data) => API.post('/monitoring/events/tab-switch', data),
}
