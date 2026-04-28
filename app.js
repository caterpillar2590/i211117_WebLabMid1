/* ============================================================
   RELIEF OPS — app.js
   Phase 1: Pure HTML/CSS/JS — No jQuery
   ============================================================ */

'use strict';

// ════════════════════════════════════════
// STATE
// ════════════════════════════════════════

let tasks = [];
let volunteers = [
  { id: 'v1', name: 'Alex Rivera',   email: 'alex@relief.org',   skills: ['First Aid','Logistics'],       status: 'available' },
  { id: 'v2', name: 'Sam Torres',    email: 'sam@relief.org',    skills: ['Medical','Search & Rescue'],   status: 'available' },
  { id: 'v3', name: 'Jordan Kim',    email: 'jordan@relief.org', skills: ['Engineering','Logistics'],     status: 'available' },
  { id: 'v4', name: 'Maya Patel',    email: 'maya@relief.org',   skills: ['First Aid','Medical'],         status: 'available' },
];

let nextTaskId = 1;
let nextVolId  = 5;

let activeFilter = 'all';
let searchQuery  = '';

// ════════════════════════════════════════
// DOM REFS
// ════════════════════════════════════════
const taskGrid        = document.getElementById('task-grid');
const emptyState      = document.getElementById('empty-state');
const taskCountBadge  = document.getElementById('task-count-badge');
const fab             = document.getElementById('fab-new-task');
const searchInput     = document.getElementById('search-input');

// Stats
const statActive     = document.getElementById('stat-active');
const statCritical   = document.getElementById('stat-critical');
const statVolunteers = document.getElementById('stat-volunteers');
const statComplete   = document.getElementById('stat-complete');

// Create Task Modal
const modalOverlay   = document.getElementById('modal-overlay');
const modalClose     = document.getElementById('modal-close');
const btnCancelTask  = document.getElementById('btn-cancel-task');
const btnCreateTask  = document.getElementById('btn-create-task');
const taskTitleInput = document.getElementById('task-title');
const taskPriority   = document.getElementById('task-priority');
const taskDesc       = document.getElementById('task-desc');
const taskMinVol     = document.getElementById('task-min-vol');
const titleError     = document.getElementById('title-error');
const descError      = document.getElementById('desc-error');
const descCharCount  = document.getElementById('desc-char-count');

// Register Volunteer Modal
const volModalOverlay = document.getElementById('vol-modal-overlay');
const volModalClose   = document.getElementById('vol-modal-close');
const btnCancelVol    = document.getElementById('btn-cancel-vol');
const btnSubmitVol    = document.getElementById('btn-submit-vol');
const volName         = document.getElementById('vol-name');
const volEmail        = document.getElementById('vol-email');
const volNameError    = document.getElementById('vol-name-error');
const volEmailError   = document.getElementById('vol-email-error');

// Volunteer List Sidebar
const volunteersList  = document.getElementById('volunteers-list');
const btnRegister     = document.getElementById('btn-register');

// Priority filter pills
const filterPills = document.querySelectorAll('.pill');

// ════════════════════════════════════════
// STATS UPDATE
// ════════════════════════════════════════
function updateStats() {
  const active    = tasks.filter(t => t.status !== 'completed').length;
  const critical  = tasks.filter(t => t.priority === 'critical' && t.status !== 'completed').length;
  const completed = tasks.filter(t => t.status === 'completed').length;
  const volCount  = volunteers.length;

  statActive.textContent    = active;
  statCritical.textContent  = critical;
  statVolunteers.textContent = volCount;
  statComplete.textContent  = completed;
  taskCountBadge.textContent = `${tasks.length} task${tasks.length !== 1 ? 's' : ''}`;

  // Disable FAB when all tasks are completed (only if tasks exist)
  const allDone = tasks.length > 0 && tasks.every(t => t.status === 'completed');
  fab.disabled = allDone;
}

// ════════════════════════════════════════
// RENDER VOLUNTEERS SIDEBAR
// ════════════════════════════════════════
function renderVolunteers() {
  volunteersList.innerHTML = '';
  volunteers.forEach(v => {
    const card = document.createElement('div');
    card.className = 'vol-card';
    card.dataset.volId = v.id;

    const initials = v.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    const skillsHtml = v.skills.length
      ? v.skills.map(s => `<span class="skill-chip">${s}</span>`).join('')
      : `<span style="font-size:.65rem;color:var(--text-muted)">No skills listed</span>`;

    card.innerHTML = `
      <div class="vol-card-top">
        <div class="vol-avatar">${initials}</div>
        <div class="vol-info">
          <div class="vol-name">${escHtml(v.name)}</div>
          <div class="vol-email">${escHtml(v.email)}</div>
        </div>
        <span class="vol-status-badge ${v.status === 'available' ? 'available' : 'on-task'}">
          ${v.status === 'available' ? 'Available' : 'On Task'}
        </span>
      </div>
      <div class="vol-skills">${skillsHtml}</div>
    `;
    volunteersList.appendChild(card);
  });
  updateStats();
}

// ════════════════════════════════════════
// RENDER TASKS
// ════════════════════════════════════════
function renderTasks() {
  // Clear existing cards (keep empty state node)
  const existing = taskGrid.querySelectorAll('.task-card');
  existing.forEach(c => c.remove());

  const query = searchQuery.trim().toLowerCase();

  const filtered = tasks.filter(t => {
    const matchPriority = activeFilter === 'all' || t.priority === activeFilter;
    const matchSearch   = query === '' || t.title.toLowerCase().includes(query);
    return matchPriority && matchSearch;
  });

  emptyState.style.display = filtered.length === 0 ? 'flex' : 'none';

  filtered.forEach(task => {
    const card = buildTaskCard(task);
    taskGrid.appendChild(card);
  });

  updateStats();
}

function buildTaskCard(task) {
  const card = document.createElement('div');
  card.className = `task-card priority-${task.priority} status-${task.status}`;
  card.dataset.taskId = task.id;

  const skillsHtml = task.requiredSkills.length
    ? task.requiredSkills.map(s => `<span class="skill-chip">${escHtml(s)}</span>`).join('')
    : `<span style="font-size:.62rem;color:var(--text-muted)">—</span>`;

  const assignedHtml = task.assignedVolunteers.length
    ? task.assignedVolunteers.map(name => `<span class="assigned-chip">${escHtml(name)}</span>`).join('')
    : `<span style="font-size:.62rem;color:var(--text-muted)">None assigned</span>`;

  const descSection = task.description
    ? `<p class="card-desc">${escHtml(task.description)}</p>`
    : '';

  card.innerHTML = `
    <div class="card-top">
      <div class="card-badges">
        <span class="priority-badge ${task.priority}">${priorityLabel(task.priority)}</span>
        <button class="status-badge ${task.status}" data-task-id="${task.id}">
          ${statusLabel(task.status)}
        </button>
      </div>
      <button class="btn-delete" data-task-id="${task.id}" title="Remove task">✕</button>
    </div>

    <h3 class="card-title">${escHtml(task.title)}</h3>
    ${descSection}

    <div class="card-meta">
      <div class="card-meta-row">
        <span class="meta-label">Skills</span>
        <div class="skills-list">${skillsHtml}</div>
      </div>
      <div class="card-meta-row">
        <span class="meta-label">Min Vol.</span>
        <span>${task.minVolunteers}</span>
      </div>
      <div class="card-meta-row">
        <span class="meta-label">Assigned</span>
        <div class="assigned-vol-list" id="assigned-list-${task.id}">${assignedHtml}</div>
      </div>
    </div>

    <div class="assign-wrap">
      <button class="btn-assign" data-task-id="${task.id}">+ Assign Volunteer</button>
      <div class="assign-dropdown hidden" id="dropdown-${task.id}"></div>
    </div>
  `;

  // ── Status badge click → cycle status
  card.querySelector('.status-badge').addEventListener('click', (e) => {
    cycleStatus(task.id);
  });

  // ── Delete button
  card.querySelector('.btn-delete').addEventListener('click', () => {
    deleteTask(task.id);
  });

  // ── Assign volunteer button
  card.querySelector('.btn-assign').addEventListener('click', (e) => {
    e.stopPropagation();
    toggleAssignDropdown(task.id);
  });

  return card;
}

// ════════════════════════════════════════
// TOGGLE ASSIGN DROPDOWN
// ════════════════════════════════════════
function toggleAssignDropdown(taskId) {
  // Close all other dropdowns first
  document.querySelectorAll('.assign-dropdown').forEach(d => {
    if (d.id !== `dropdown-${taskId}`) d.classList.add('hidden');
  });

  const dropdown = document.getElementById(`dropdown-${taskId}`);
  if (!dropdown) return;

  const task = tasks.find(t => t.id === taskId);
  if (!task) return;

  // Build dropdown items — exclude already-assigned volunteers
  const available = volunteers.filter(
    v => v.status === 'available' && !task.assignedVolunteers.includes(v.name)
  );

  if (available.length === 0) {
    dropdown.innerHTML = `<div class="dropdown-empty">No available volunteers</div>`;
  } else {
    dropdown.innerHTML = available.map(v => `
      <div class="dropdown-item" data-vol-id="${v.id}">
        <span>${escHtml(v.name)}</span>
        <span class="dropdown-item-skills">${v.skills.join(', ') || 'No skills'}</span>
      </div>
    `).join('');

    dropdown.querySelectorAll('.dropdown-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        assignVolunteer(taskId, item.dataset.volId);
        dropdown.classList.add('hidden');
      });
    });
  }

  dropdown.classList.toggle('hidden');
}

// Close dropdowns on outside click
document.addEventListener('click', () => {
  document.querySelectorAll('.assign-dropdown').forEach(d => d.classList.add('hidden'));
});

// ════════════════════════════════════════
// ASSIGN VOLUNTEER TO TASK
// ════════════════════════════════════════
function assignVolunteer(taskId, volId) {
  const task = tasks.find(t => t.id === taskId);
  const vol  = volunteers.find(v => v.id === volId);
  if (!task || !vol) return;

  task.assignedVolunteers.push(vol.name);
  vol.status = 'on-task';

  renderTasks();
  renderVolunteers();
}

// ════════════════════════════════════════
// CYCLE STATUS
// ════════════════════════════════════════
function cycleStatus(taskId) {
  const task = tasks.find(t => t.id === taskId);
  if (!task) return;
  if (task.status === 'completed') return; // no cycling back

  const cycle = { pending: 'active', active: 'completed' };
  task.status = cycle[task.status] || 'pending';

  renderTasks();
}

// ════════════════════════════════════════
// DELETE TASK
// ════════════════════════════════════════
function deleteTask(taskId) {
  const idx = tasks.findIndex(t => t.id === taskId);
  if (idx === -1) return;

  // Free assigned volunteers
  const task = tasks[idx];
  task.assignedVolunteers.forEach(name => {
    const vol = volunteers.find(v => v.name === name);
    if (vol) vol.status = 'available';
  });

  tasks.splice(idx, 1);
  renderTasks();
  renderVolunteers();
}

// ════════════════════════════════════════
// CREATE TASK MODAL
// ════════════════════════════════════════
function openTaskModal() {
  clearTaskForm();
  modalOverlay.classList.add('open');
  modalOverlay.setAttribute('aria-hidden', 'false');
  taskTitleInput.focus();
}

function closeTaskModal() {
  modalOverlay.classList.remove('open');
  modalOverlay.setAttribute('aria-hidden', 'true');
}

function clearTaskForm() {
  taskTitleInput.value = '';
  taskDesc.value = '';
  taskMinVol.value = 1;
  taskPriority.value = 'medium';
  descCharCount.textContent = '0 / 200';
  descCharCount.classList.remove('over');
  titleError.classList.remove('visible');
  descError.classList.remove('visible');
  taskTitleInput.classList.remove('error');
  taskDesc.classList.remove('error');

  // Uncheck all skills
  document.querySelectorAll('#modal-create-task input[type="checkbox"]').forEach(cb => {
    cb.checked = false;
  });
}

// Validate & create task
function handleCreateTask() {
  let valid = true;

  // Title validation: min 5 chars
  const title = taskTitleInput.value.trim();
  if (title.length < 5) {
    titleError.classList.add('visible');
    taskTitleInput.classList.add('error');
    valid = false;
  } else {
    titleError.classList.remove('visible');
    taskTitleInput.classList.remove('error');
  }

  // Description validation: max 200 chars
  const desc = taskDesc.value;
  if (desc.length > 200) {
    descError.classList.add('visible');
    taskDesc.classList.add('error');
    valid = false;
  } else {
    descError.classList.remove('visible');
    taskDesc.classList.remove('error');
  }

  if (!valid) return;

  // Collect required skills
  const checkedSkills = [...document.querySelectorAll('#modal-create-task input[type="checkbox"]:checked')]
    .map(cb => cb.value);

  const newTask = {
    id:                 `t${nextTaskId++}`,
    title:              title,
    description:        desc.trim(),
    priority:           taskPriority.value,
    status:             'pending',
    minVolunteers:      parseInt(taskMinVol.value) || 1,
    requiredSkills:     checkedSkills,
    assignedVolunteers: [],
  };

  tasks.push(newTask);
  closeTaskModal();
  renderTasks();
}

// ── Char counter for description
taskDesc.addEventListener('input', () => {
  const len = taskDesc.value.length;
  descCharCount.textContent = `${len} / 200`;
  descCharCount.classList.toggle('over', len > 200);
});

// ── Events
fab.addEventListener('click', () => { if (!fab.disabled) openTaskModal(); });
modalClose.addEventListener('click', closeTaskModal);
btnCancelTask.addEventListener('click', closeTaskModal);
btnCreateTask.addEventListener('click', handleCreateTask);

modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) closeTaskModal();
});

// ════════════════════════════════════════
// REGISTER VOLUNTEER MODAL
// ════════════════════════════════════════
function openVolModal() {
  clearVolForm();
  volModalOverlay.classList.add('open');
  volModalOverlay.setAttribute('aria-hidden', 'false');
  volName.focus();
}

function closeVolModal() {
  volModalOverlay.classList.remove('open');
  volModalOverlay.setAttribute('aria-hidden', 'true');
}

function clearVolForm() {
  volName.value  = '';
  volEmail.value = '';
  volNameError.classList.remove('visible');
  volEmailError.classList.remove('visible');
  volName.classList.remove('error');
  volEmail.classList.remove('error');

  document.querySelectorAll('#modal-register-vol input[type="checkbox"]').forEach(cb => {
    cb.checked = false;
  });
}

function handleRegisterVol() {
  let valid = true;
  const name  = volName.value.trim();
  const email = volEmail.value.trim();

  if (!name) {
    volNameError.classList.add('visible');
    volName.classList.add('error');
    valid = false;
  } else {
    volNameError.classList.remove('visible');
    volName.classList.remove('error');
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    volEmailError.classList.add('visible');
    volEmail.classList.add('error');
    valid = false;
  } else {
    volEmailError.classList.remove('visible');
    volEmail.classList.remove('error');
  }

  if (!valid) return;

  const selectedSkills = [...document.querySelectorAll('#modal-register-vol input[type="checkbox"]:checked')]
    .map(cb => cb.value);

  const newVol = {
    id:     `v${nextVolId++}`,
    name,
    email,
    skills: selectedSkills,
    status: 'available',
  };

  volunteers.push(newVol);
  closeVolModal();
  renderVolunteers();
}

btnRegister.addEventListener('click', openVolModal);
volModalClose.addEventListener('click', closeVolModal);
btnCancelVol.addEventListener('click', closeVolModal);
btnSubmitVol.addEventListener('click', handleRegisterVol);

volModalOverlay.addEventListener('click', (e) => {
  if (e.target === volModalOverlay) closeVolModal();
});

// ════════════════════════════════════════
// PRIORITY FILTER TABS
// ════════════════════════════════════════
filterPills.forEach(pill => {
  pill.addEventListener('click', () => {
    filterPills.forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    activeFilter = pill.dataset.priority;
    renderTasks();
  });
});

// ════════════════════════════════════════
// SEARCH INPUT
// ════════════════════════════════════════
searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value;
  renderTasks();
});

// ════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════
function escHtml(str) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

function statusLabel(status) {
  return { pending: '⏳ Pending', active: '🔥 Active', completed: '✅ Completed' }[status] || status;
}

function priorityLabel(priority) {
  return { critical: '⚡ Critical', high: '🔴 High', medium: '🟡 Medium', low: '🟢 Low' }[priority] || priority;
}

// ════════════════════════════════════════
// INIT — seed some sample tasks
// ════════════════════════════════════════
(function init() {
  tasks = [
    {
      id: `t${nextTaskId++}`,
      title: 'Medical Triage — Sector 4',
      description: 'Set up emergency medical triage station at Sector 4 community hall. Requires trained medics.',
      priority: 'critical',
      status: 'active',
      minVolunteers: 3,
      requiredSkills: ['Medical', 'First Aid'],
      assignedVolunteers: ['Alex Rivera'],
    },
    {
      id: `t${nextTaskId++}`,
      title: 'Supply Distribution Hub',
      description: 'Coordinate incoming food and water supply deliveries at the central distribution point.',
      priority: 'high',
      status: 'pending',
      minVolunteers: 2,
      requiredSkills: ['Logistics'],
      assignedVolunteers: [],
    },
    {
      id: `t${nextTaskId++}`,
      title: 'Bridge Structural Assessment',
      description: 'Assess flood-damaged bridge on Route 7 for structural safety.',
      priority: 'high',
      status: 'pending',
      minVolunteers: 2,
      requiredSkills: ['Engineering'],
      assignedVolunteers: [],
    },
    {
      id: `t${nextTaskId++}`,
      title: 'Missing Persons Search — North Grid',
      description: 'Coordinate search teams in the northern residential grid.',
      priority: 'critical',
      status: 'pending',
      minVolunteers: 5,
      requiredSkills: ['Search & Rescue', 'First Aid'],
      assignedVolunteers: [],
    },
    {
      id: `t${nextTaskId++}`,
      title: 'Shelter Registration',
      description: '',
      priority: 'medium',
      status: 'pending',
      minVolunteers: 1,
      requiredSkills: ['Logistics'],
      assignedVolunteers: [],
    },
  ];

  // Mark Alex as on-task (assigned in seed data)
  const alex = volunteers.find(v => v.name === 'Alex Rivera');
  if (alex) alex.status = 'on-task';

  renderVolunteers();
  renderTasks();
})();
