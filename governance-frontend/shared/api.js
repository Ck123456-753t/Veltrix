const API_PREFIX = '/api/v1';
const ACTIVE_INSTITUTION_KEY = 'veltrix_active_institution';
let csrfToken = '';

function institutionId() {
  try { return sessionStorage.getItem(ACTIVE_INSTITUTION_KEY) || ''; }
  catch { return ''; }
}

async function request(path, { method = 'GET', body, csrf = false } = {}) {
  const headers = { Accept: 'application/json' };
  const activeInstitution = institutionId();
  if (activeInstitution) headers['X-Institution-Id'] = activeInstitution;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (csrf) {
    if (!csrfToken) await api.session();
    if (!csrfToken) throw new Error('Refresh your authenticated VELTRIX session before continuing.');
    headers['X-CSRF-Token'] = csrfToken;
  }
  const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || ''}${API_PREFIX}${path}`, {
    method, headers, credentials: 'include', cache: 'no-store',
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.message || payload.error || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  if (payload.csrfToken) csrfToken = payload.csrfToken;
  return payload;
}

export const api = Object.freeze({
  session: async () => {
    const result = await request('/session');
    csrfToken = result.csrfToken || '';
    const selected = result.selectedInstitution?.id;
    try {
      if (selected) sessionStorage.setItem(ACTIVE_INSTITUTION_KEY, selected);
      else if (result.authenticated === false) sessionStorage.removeItem(ACTIVE_INSTITUTION_KEY);
    } catch { /* The current authenticated session remains usable. */ }
    return result;
  },
  selectInstitution: async id => {
    const result = await request('/auth/context', { method: 'POST', body: { institutionId: id }, csrf: true });
    try { sessionStorage.setItem(ACTIVE_INSTITUTION_KEY, result.institutionId || id); }
    catch { /* Use the selection in memory for this navigation. */ }
    return result;
  },
  offices: () => request('/governance/offices'),
  accessContext: officeId => request(`/governance/offices/${encodeURIComponent(officeId)}/access-context`),
  configuration: officeId => request(`/governance/offices/${encodeURIComponent(officeId)}/configuration`),
  members: officeId => request(`/governance/offices/${encodeURIComponent(officeId)}/members`),
  leadership: officeId => request(`/governance/offices/${encodeURIComponent(officeId)}/leadership`),
  activateOffice: (officeId, status) => request(`/governance/offices/${encodeURIComponent(officeId)}/activation`, { method: 'PATCH', body: { status }, csrf: true }),
  records: officeId => request(`/governance/offices/${encodeURIComponent(officeId)}/records`),
  createRecord: (officeId, value) => request(`/governance/offices/${encodeURIComponent(officeId)}/records`, { method: 'POST', body: value, csrf: true })
});