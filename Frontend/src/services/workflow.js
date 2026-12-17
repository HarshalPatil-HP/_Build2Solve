import api from './apiClient';

export const load = path => api.get(path).then(result => result.data);
export const addScan = (inspectionId, scanId) =>
  api.post('/inspections/' + encodeURIComponent(inspectionId) + '/scans', { scanId });
export const updateStatus = (path, status) => api.patch(path, { status });
export const create = (path, form) => api.post(path, Object.fromEntries(new FormData(form))).then(result => result.data);
