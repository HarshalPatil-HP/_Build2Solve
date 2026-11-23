import assert from 'node:assert/strict';
import { createElement as el } from 'react';
import { renderToStaticMarkup as render } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const load = path => server.ssrLoadModule('/src/' + path);
  const { default: client } = await load('services/apiClient.js');
  const { loadDashboardSummary } = await load('services/dashboardService.js');
  const { DashboardSummary } = await load('pages/admin/AdminDashboardPage.jsx');
  const { AuthProvider } = await load('context/AuthContext.jsx');
  const { default: RequireRole } = await load('routes/RequireRole.jsx');
  globalThis.localStorage = { getItem: key => key === 'user' ? JSON.stringify({ role: 'user' }) : 'mock' };
  const blocked = render(el(MemoryRouter, {}, el(AuthProvider, {}, el(RequireRole, { roles: ['admin'] }, 'Private summary'))));
  assert.match(blocked, /Access denied/);
  assert.doesNotMatch(blocked, /Private summary/);
  let data = { totalScans: 0, complianceRate: 0, violationsByField: [], scansOverTime: [], topCompaniesByRisk: [] };
  client.defaults.adapter = async config => {
    assert.equal(config.url, '/dashboard/summary');
    return { config, status: 200, data: { statusCode: 200, success: true, message: 'Success', data } };
  };
  assert.match(render(el(DashboardSummary)), /Loading dashboard summary/);
  const zero = render(el(DashboardSummary, await loadDashboardSummary()));
  for (const text of ['>0<', '>0%<', 'No recorded violations', 'No scans in the last 30 days']) assert(zero.includes(text));
  data = {};
  const missing = render(el(DashboardSummary, await loadDashboardSummary()));
  assert.match(missing, /Unavailable/);
  assert.match(missing, /Data unavailable/);
  assert.doesNotMatch(missing, />0%?</);
  client.defaults.adapter = async () => { throw Error('Offline'); };
  assert.match(render(el(DashboardSummary, await loadDashboardSummary())), /role="alert".*Could not load/);
  console.log('PASS: loading, zero metrics, empty series, missing values, request failure and non-admin access denied');
} finally { await server.close(); }
