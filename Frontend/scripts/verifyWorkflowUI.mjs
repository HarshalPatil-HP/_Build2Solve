import assert from 'node:assert/strict';
import { createElement as el } from 'react';
import { renderToStaticMarkup as render } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const load = path => server.ssrLoadModule('/src/' + path);
  const { default: client } = await load('services/apiClient.js');
  const { addScan, updateStatus } = await load('services/workflow.js');
  const { Complaint } = await load('pages/shared/ComplaintsPage.jsx');
  const { Visit } = await load('pages/inspector/InspectionsPage.jsx');
  const { LocationForm } = await load('pages/shared/WorkList.jsx');
  const html = (view, props) => render(el(MemoryRouter, {}, el(view, props)));
  const item = { _id: 'c', status: 'submitted', scanId: 'sample', createdAt: new Date() };
  assert.doesNotMatch(html(Complaint, { item }), /PDF|Start review/);
  assert.match(html(Complaint, { item, admin: true }), /PDF.*DOCX.*Start review/);
  item.status = 'under-review';
  assert.match(html(Complaint, { item, admin: true }), /Mark resolved/);
  item.status = 'resolved';
  assert.doesNotMatch(html(Complaint, { item, admin: true }), /Mark resolved|Start review/);
  const visit = { _id: 'a', status: 'open', scans: [item] };
  assert.match(html(Visit, { visit }), /inspection=a.*View result.*File complaint/);
  visit.status = 'closed';
  assert.doesNotMatch(html(Visit, { visit }), /inspection=a|Close inspection/);
  assert.match(html(LocationForm), /address.*GPS location \(optional\)/);
  globalThis.localStorage = { getItem: () => null };
  const requests = [];
  client.defaults.adapter = async config => {
    requests.push([config.method, config.url, JSON.parse(config.data)]);
    return { config, status: 200, data: { success: true } };
  };
  await addScan('a', 'sample');
  await updateStatus('/auth/inspectors/b', 'active');
  assert.deepEqual(requests, [
    ['post', '/inspections/a/scans', { scanId: 'sample' }],
    ['patch', '/auth/inspectors/b', { status: 'active' }],
  ]);
  console.log('PASS: complaints, report visibility, open/closed visits, optional GPS, scan linking and approval requests');
} finally { await server.close(); }
