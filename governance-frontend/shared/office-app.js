import { api } from './api.js';

const element = (tag, attributes = {}, text = '') => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text) node.textContent = text;
  return node;
};

function showMessage(root, text, kind = 'info') {
  root.replaceChildren();
  const panel = element('section', { class: `office-message ${kind}`, role: kind === 'error' ? 'alert' : 'status' });
  panel.append(element('h1', {}, kind === 'error' ? 'Workspace unavailable' : 'VELTRIX governance workspace'));
  panel.append(element('p', {}, text));
  root.append(panel);
}

function renderDashboard(root, config, office, access) {
  const shell = element('div', { class: 'office-shell' });
  const aside = element('aside', { class: 'office-sidebar' });
  const brand = element('a', { class: 'office-brand', href: './' });
  brand.append(element('span', { class: 'office-mark' }, config.brand.mark));
  const label = element('span');
  label.append(element('strong', {}, 'VELTRIX'));
  label.append(element('small', {}, config.brand.subtitle));
  brand.append(label);
  aside.append(brand);
  aside.append(element('p', { class: 'office-navigation-label' }, 'OFFICE NAVIGATION'));
  const nav = element('nav', { 'aria-label': `${config.name} navigation` });
  for (const item of config.navigation) {
    const link = element('a', { href: `#${item.route}`, 'data-route': item.route }, item.label);
    nav.append(link);
  }
  aside.append(nav);
  aside.append(element('small', { class: 'office-identity' }, `${config.name} · VELTRIX`));
  const main = element('main', { class: 'office-main' });
  const top = element('header', { class: 'office-topbar' });
  top.append(element('span', {}, `VELTRIX / Governance / ${config.name}`));
  top.append(element('span', {}, office.name));
  main.append(top);
  const content = element('section', { class: 'office-content' });
  content.append(element('p', { class: 'office-kicker' }, 'INSTITUTIONAL GOVERNANCE'));
  content.append(element('h1', {}, `${config.name} dashboard`));
  content.append(element('p', { class: 'office-description' }, config.description));
  const metrics = element('div', { class: 'office-metrics' });
  for (const [title, value] of [
    ['Workspace status', office.status],
    ['Your office role', access.administration ? 'Office administrator' : access.leadership ? 'Office leadership' : access.membership ? 'Office member' : 'Delegated access'],
    ['Granted permissions', String(access.permissions?.length || 0)]
  ]) {
    const card = element('article', { class: 'office-card' });
    card.append(element('span', {}, title));
    card.append(element('strong', {}, value));
    metrics.append(card);
  }
  content.append(metrics);
  const panel = element('section', { class: 'office-panel' });
  panel.append(element('h2', {}, 'Dedicated office workspace'));
  panel.append(element('p', {}, 'Authentication, institution selection, and office authorization are provided by the shared VELTRIX services. API operations are restricted to this office and the selected institution.'));
  panel.append(element('p', { class: 'office-scope' }, `Operational scope: ${(office.configuration?.operationalScope || []).join(', ') || 'Configured by office administration'}`));
  if (office.status === 'inactive' && access.administration) {
    const activate = element('button', { type: 'button' }, 'Activate office workspace');
    activate.addEventListener('click', async () => {
      activate.disabled = true;
      try {
        await api.activateOffice(office._id, 'active');
        location.reload();
      } catch (error) {
        activate.disabled = false;
        panel.append(element('p', { role: 'alert' }, error.message));
      }
    });
    panel.append(activate);
  }
  main.append(content);
  shell.append(aside, main);
  root.replaceChildren(shell);
  for (const link of nav.querySelectorAll('a')) {
    link.addEventListener('click', async event => {
      event.preventDefault();
      await renderSection(content, office, access, config, link.dataset.route);
    });
  }
  const firstRoute = config.navigation[0]?.route || 'dashboard';
  renderSection(content, office, access, config, location.hash.slice(1) || firstRoute);
}

async function renderSection(content, office, access, config, route) {
  const previousPanel = content.querySelector('.office-live-panel');
  if (previousPanel) previousPanel.remove();
  const panel = element('section', { class: 'office-panel office-live-panel', 'aria-live': 'polite' });
  const heading = config.navigation.find(item => item.route === route)?.label || 'Dashboard';
  panel.append(element('h2', {}, heading));
  content.append(panel);
  try {
    if (route === 'configuration') {
      const result = await api.configuration(office._id);
      panel.append(element('pre', {}, JSON.stringify(result.configuration, null, 2)));
    } else if (route === 'members') {
      const result = await api.members(office._id);
      panel.append(element('p', {}, `${result.assignments?.length || 0} office member assignment(s).`));
    } else if (route === 'leadership') {
      const result = await api.leadership(office._id);
      panel.append(element('p', {}, `${result.assignments?.length || 0} leadership assignment(s).`));
    } else if (route === 'records') {
      const result = await api.records(office._id);
      panel.append(element('p', {}, `${result.records?.length || 0} governance record(s) in this office.`));
      for (const record of result.records || []) {
        const card = element('article', { class: 'office-record' });
        card.append(element('strong', {}, record.referenceNumber));
        card.append(element('span', {}, record.title));
        panel.append(card);
      }
      if (access.permissions?.includes('office.create')) {
        const form = element('form', { class: 'office-record-form' });
        const title = element('input', { name: 'title', required: '', minlength: '2', maxlength: '240', placeholder: 'Record title' });
        const submit = element('button', { type: 'submit' }, 'Create draft record');
        form.append(title, submit);
        form.addEventListener('submit', async event => {
          event.preventDefault();
          submit.disabled = true;
          try {
            const created = await api.createRecord(office._id, { title: title.value, category: 'general', classification: 'internal', status: 'draft' });
            panel.append(element('p', { role: 'status' }, `Created ${created.record.referenceNumber}`));
            form.reset();
          } catch (error) { panel.append(element('p', { role: 'alert' }, error.message)); }
          finally { submit.disabled = false; }
        });
        panel.append(form);
      }
    } else {
      panel.append(element('p', {}, `${config.name} workspace is active. Office-specific workflows will be delivered against the shared, office-authorized governance API.`));
    }
  } catch (error) {
    panel.append(element('p', { role: 'alert' }, error.message));
  }
}

async function initialize(root, config) {
  showMessage(root, 'Checking your shared VELTRIX session…');
  try {
    let session = await api.session();
    if (!session.authenticated) {
      showMessage(root, 'Sign in through the VELTRIX institutional portal, then reopen this office workspace.', 'error');
      return;
    }
    const institutions = session.institutions || [];
    let institution = session.selectedInstitution;
    if (!institution) {
      if (institutions.length === 1) {
        await api.selectInstitution(institutions[0].id);
        session = await api.session();
        institution = session.selectedInstitution;
      } else if (institutions.length > 1) {
        root.replaceChildren();
        const section = element('section', { class: 'office-message' });
        section.append(element('h1', {}, 'Select an institution'));
        section.append(element('p', {}, 'Choose an institution already available to your authenticated VELTRIX account.'));
        const select = element('select', { 'aria-label': 'Institution' });
        select.append(element('option', { value: '' }, 'Choose an institution'));
        for (const item of institutions) select.append(element('option', { value: item.id }, item.displayName));
        const button = element('button', {}, 'Continue');
        button.addEventListener('click', async () => {
          if (!select.value) return;
          button.disabled = true;
          try { await api.selectInstitution(select.value); await initialize(root, config); }
          catch (error) { showMessage(root, error.message, 'error'); }
        });
        section.append(select, button);
        root.append(section);
        return;
      } else {
        showMessage(root, 'Your account has no active institutional membership. Contact your institution administrator.', 'error');
        return;
      }
    }
    const { offices } = await api.offices();
    const office = offices.find(item => item.officeType === config.officeType);
    if (!office) {
      showMessage(root, `No ${config.name} office is registered or assigned to your account in ${institution?.displayName || 'the selected institution'}. Office access is not inferred from university administrator status.`, 'error');
      return;
    }
    const access = await api.accessContext(office._id);
    renderDashboard(root, config, office, access);
  } catch (error) {
    showMessage(root, error.message || 'The shared VELTRIX service is unavailable.', 'error');
  }
}

export function startOfficeApp(config) {
  const root = document.getElementById('office-root');
  if (!root) throw new Error('Office application root element is missing.');
  document.title = `${config.name} | VELTRIX`;
  initialize(root, config);
}