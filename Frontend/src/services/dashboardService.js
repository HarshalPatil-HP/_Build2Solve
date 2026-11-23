import apiClient from './apiClient';

export const dashboardService = {
  getSummary: async () => {
    return apiClient.get('/dashboard/summary');
  },
};

export async function loadDashboardSummary() {
  try {
    const response = await dashboardService.getSummary();
    return { data: response.data ?? null };
  } catch {
    return { error: true };
  }
}

export default dashboardService;
