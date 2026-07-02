// =============================================================
// DentaTurnos — Lógica del sistema de turnos
// =============================================================

// ── STATE ──────────────────────────────────────────────────
const COLORS = ['c1','c2','c3','c4','c5','c6','c7','c8'];
let services = [
  { id: 1, name: 'Limpieza dental',    color: 'c1' },
  { id: 2, name: 'Extracción',         color: 'c4' },
  { id: 3, name: 'Ortodoncia',         color: 'c2' },
  { id: 4, name: 'Blanqueamiento',     color: 'c3' },
  { id: 5, name: 'Radiografía',        color: 'c8' },
  { id: 6, name: 'Otros',              color: 'c5', isOther: true },
];
let queue         = [];   // { id, num, name, dni, phone, email, notes, svcId, svcName, svcColor, otherDetail, time, status:'wait'|'active'|'done' }
let turnCounter   = 0;
let serviceIdCnt  = 10;
let activePatient = null;
let doneCount     = 0;
let addSvcOpen    = false;

// ── CLOCK ──────────────────────────────────────────────────
function tickClock() {
  const now = new Date();
  document.getElementById('clock').textContent =
    now.toLocaleTimeString('es-AR', { hour:'2-digit', minute:'2-digit', second:'2-digit' });
  const d = now.toLocaleDateString('es-AR', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
  document.getElementById('dateLabel').textContent = d;
  document.getElementById('boardDate').textContent =
    now.toLocaleDateString('es-AR', { weekday:'short', day:'numeric', month:'short' });
}
tickClock();
setInterval(tickClock, 1000);

// ── NAV (botonera de navegación) ────────────────────────────
function scrollToSection(id, btn) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('is-active'));
  if (btn) btn.classList.add('is-active');
}

// ── SERVICES ───────────────────────────────────────────────
function renderServices() {
  const list = document.getElementById('serviceList');
  const sel  = document.getElementById('serviceSelect');
  list.innerHTML = '';
  sel.innerHTML  = '<option value="">— Seleccionar servicio —</option>';
  services.forEach(s => {
    const tag = document.createElement('div');
    tag.className = 'tag';
    const removeBtn = s.isOther ? '' : `<button type="button" class="remove" onclick="removeService(${s.id})" aria-label="Quitar ${s.name}">×</button>`;
    tag.innerHTML = `<span class="dot ${s.color}"></span>${s.name}${removeBtn}`;
    list.appendChild(tag);

    const opt = document.createElement('option');
    opt.value = s.id; opt.textContent = s.name;
    sel.appendChild(opt);
  });
}

function toggleAddService() {
  addSvcOpen = !addSvcOpen;
  const f = document.getElementById('addServiceForm');
  f.classList.toggle('is-open', addSvcOpen);
  if (addSvcOpen) document.getElementById('newServiceName').focus();
}

function addService() {
  const name = document.getElementById('newServiceName').value.trim();
  if (!name) return;
  const color = COLORS[services.length % COLORS.length];
  services.splice(services.length - 1, 0, { id: ++serviceIdCnt, name, color });
  document.getElementById('newServiceName').value = '';
  toggleAddService();
  renderServices();
  toast(`Servicio "${name}" agregado`);
}

function removeService(id) {
  const svc = services.find(s => s.id === id);
  if (svc && svc.isOther) { toast('⚠️ "Otros" no se puede eliminar'); return; }
  services = services.filter(s => s.id !== id);
  renderServices();
}

// ── QUEUE / DATOS PERSONALES ────────────────────────────────
function addPatient() {
  const nameEl  = document.getElementById('patientName');
  const dniEl   = document.getElementById('patientDni');
  const phoneEl = document.getElementById('patientPhone');
  const emailEl = document.getElementById('patientEmail');
  const notesEl = document.getElementById('patientNotes');
  const svcEl   = document.getElementById('serviceSelect');
  const otherEl = document.getElementById('otherServiceDetail');

  const name = nameEl.value.trim();
  const dni  = dniEl.value.trim();
  const svcId = parseInt(svcEl.value);

  if (!name) { nameEl.focus(); toast('⚠️ Ingresá el nombre y apellido'); return; }
  if (!dni)  { dniEl.focus();  toast('⚠️ Ingresá el DNI del paciente'); return; }
  if (!svcId) { svcEl.focus(); toast('⚠️ Seleccioná un servicio'); return; }

  const svc = services.find(s => s.id === svcId);
  if (svc.isOther && !otherEl.value.trim()) { otherEl.focus(); toast('⚠️ Detallá el servicio "Otros"'); return; }

  turnCounter++;
  queue.push({
    id: Date.now(),
    num: turnCounter,
    name,
    dni,
    phone: phoneEl.value.trim(),
    email: emailEl.value.trim(),
    notes: notesEl.value.trim(),
    svcId, svcName: svc.name, svcColor: svc.color,
    otherDetail: svc.isOther ? otherEl.value.trim() : '',
    time: new Date().toLocaleTimeString('es-AR', { hour:'2-digit', minute:'2-digit' }),
    status: 'wait'
  });

  [nameEl, dniEl, phoneEl, emailEl, notesEl, otherEl].forEach(el => el.value = '');
  svcEl.value = '';
  document.getElementById('otherServiceRow').style.display = 'none';

  renderAll();
  toast(`🎫 Turno #${turnCounter} asignado a ${name}`);
}

function callNext() {
  const waiting = queue.filter(p => p.status === 'wait');
  if (!waiting.length) { toast('⚠️ No hay pacientes en espera'); return; }
  if (activePatient) activePatient.status = 'done';
  const next = waiting[0];
  next.status = 'active';
  activePatient = next;
  renderAll();
  animateTurn();
  toast(`📢 ¡Turno #${next.num} — ${next.name}!`);
}

function markDone() {
  if (!activePatient) { toast('⚠️ No hay turno activo'); return; }
  activePatient.status = 'done';
  doneCount++;
  activePatient = null;
  renderAll();
  toast('✅ Paciente atendido');
}

function removeFromQueue(id) {
  queue = queue.filter(p => p.id !== id);
  if (activePatient && activePatient.id === id) activePatient = null;
  renderAll();
  toast('🗑️ Turno eliminado');
}

function clearAll() {
  if (!confirm('¿Limpiar toda la cola?')) return;
  queue = []; activePatient = null; turnCounter = 0; doneCount = 0;
  renderAll();
  toast('🗑️ Cola limpiada');
}

function animateTurn() {
  const el = document.getElementById('turnNumber');
  el.classList.remove('blink');
  void el.offsetWidth;
  el.classList.add('blink');
}

// ── FICHA DE PACIENTE (modal con datos personales) ──────────
function openPatientCard(id) {
  const p = queue.find(p => p.id === id);
  if (!p) return;
  document.getElementById('modalName').textContent = p.name;
  document.getElementById('modalDni').textContent   = p.dni || '—';
  document.getElementById('modalPhone').textContent = p.phone || '—';
  document.getElementById('modalEmail').textContent = p.email || '—';
  document.getElementById('modalSvc').textContent   = p.svcName + (p.otherDetail ? ` (${p.otherDetail})` : '');
  document.getElementById('modalTurn').textContent  = '#' + String(p.num).padStart(2,'0');
  const notesWrap = document.getElementById('modalNotesWrap');
  if (p.notes) {
    notesWrap.style.display = 'block';
    document.getElementById('modalNotes').textContent = p.notes;
  } else {
    notesWrap.style.display = 'none';
  }
  document.getElementById('patientModal').classList.add('show');
}

function closePatientCard() {
  document.getElementById('patientModal').classList.remove('show');
}

// ── RENDER ALL ─────────────────────────────────────────────
function renderAll() {
  renderBoard();
  renderNextCards();
  renderStats();
  renderQueueList();
}

function renderBoard() {
  const numEl  = document.getElementById('turnNumber');
  const nameEl = document.getElementById('boardName');
  const svcEl  = document.getElementById('boardService');
  const idleEl = document.getElementById('boardIdle');
  if (activePatient) {
    numEl.style.opacity = '1';
    numEl.textContent   = String(activePatient.num).padStart(2, '0');
    nameEl.textContent  = activePatient.name;
    svcEl.textContent   = activePatient.svcName;
    idleEl.style.display = 'none';
  } else {
    numEl.style.opacity = '.2';
    numEl.textContent   = '—';
    nameEl.textContent  = '';
    svcEl.textContent   = '';
    idleEl.style.display = 'block';
  }
}

function renderNextCards() {
  const waiting = queue.filter(p => p.status === 'wait');
  for (let i = 0; i < 3; i++) {
    const p = waiting[i];
    const n = i + 1;
    document.getElementById(`next${n}num`).textContent = p ? String(p.num).padStart(2,'0') : '—';
    const nameEl = document.getElementById(`next${n}name`);
    const svcEl  = document.getElementById(`next${n}svc`);
    if (p) {
      nameEl.textContent = p.name;
      nameEl.className   = 'next-card-name';
      svcEl.textContent  = p.svcName;
    } else {
      nameEl.textContent = 'Sin turno';
      nameEl.className   = 'next-card-empty';
      svcEl.textContent  = '';
    }
  }
}

function renderStats() {
  const waiting = queue.filter(p => p.status === 'wait').length;
  document.getElementById('statWaiting').textContent = waiting;
  document.getElementById('statDone').textContent    = doneCount;
  document.getElementById('statTotal').textContent   = turnCounter;
}

function renderQueueList() {
  const el = document.getElementById('queueList');
  const visible = queue.filter(p => p.status !== 'done');
  if (!visible.length) {
    el.innerHTML = `<li class="empty-state"><div class="empty-icon">🪑</div><p>La sala de espera está vacía</p></li>`;
    return;
  }
  el.innerHTML = visible.map(p => {
    const badge = p.status === 'active'
      ? `<span class="badge badge-active">En atención</span>`
      : `<span class="badge badge-wait">Esperando</span>`;
    return `
      <li class="queue-item">
        <div class="q-num ${p.status === 'active' ? 'active' : ''}">${String(p.num).padStart(2,'0')}</div>
        <div class="q-info" onclick="openPatientCard(${p.id})" title="Ver ficha del paciente">
          <div class="q-name">${p.name}</div>
          <div class="q-service">${p.svcName}</div>
        </div>
        <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px;">
          ${badge}
          <div class="q-time">${p.time}</div>
        </div>
        <div class="q-actions">
          <button type="button" class="btn btn-outline btn-sm" onclick="openPatientCard(${p.id})" title="Ver ficha">👤</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="removeFromQueue(${p.id})" title="Eliminar">✕</button>
        </div>
      </li>`;
  }).join('');
}

// ── TOAST ──────────────────────────────────────────────────
let toastTimer;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
}

// ── EVENTOS ────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('serviceSelect').addEventListener('change', function() {
    const svc = services.find(s => s.id === parseInt(this.value));
    document.getElementById('otherServiceRow').style.display = (svc && svc.isOther) ? 'block' : 'none';
  });

  document.getElementById('patientName').addEventListener('keydown', e => {
    if (e.key === 'Enter') addPatient();
  });
  document.getElementById('newServiceName').addEventListener('keydown', e => {
    if (e.key === 'Enter') addService();
  });
  document.getElementById('patientModal').addEventListener('click', e => {
    if (e.target.id === 'patientModal') closePatientCard();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closePatientCard();
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if (e.key === 'n' || e.key === 'N') callNext();
    if (e.key === 'd' || e.key === 'D') markDone();
  });

  renderServices();
  renderAll();
});
