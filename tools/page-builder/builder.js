// Local page builder, slice 1. Plain ES modules; the model, history and renderer are the SAME files the site tests use.
import * as M from '/lib/page-model.js';
import * as H from '/lib/page-history.js';
import { renderPreviewBody } from '/lib/page-render-plain.js';

const $ = (id) => document.getElementById(id);
let hist; // History
let revs = []; // Revision[]
let selected = null;
let saveTimer = null;
let width = 1440;

const DEFAULTS = {
  hero: { type: 'hero', heading: 'New headline', lede: 'A short answer-first intro.' },
  'section-heading': { type: 'section-heading', heading: 'Section heading' },
  'rich-text': { type: 'rich-text', body: 'Write something here.', width: 'text' },
  banner: { type: 'banner', tone: 'info', text: 'A short notice.' },
  'cta-band': {
    type: 'cta-band',
    heading: 'Ready to talk?',
    text: 'Tell us what you need.',
    cta: { label: 'Contact us', target: { kind: 'internal', path: '/contact/' } },
  },
  faq: { type: 'faq', heading: 'Questions', items: [{ q: 'A question?', a: 'An answer.' }] },
  'card-grid': {
    type: 'card-grid',
    style: 'cards',
    cards: [
      { title: 'First card', text: 'Short text.' },
      { title: 'Second card', text: 'Short text.' },
    ],
  },
};

const page = () => hist.present;
const say = (t) => {
  $('live').textContent = '';
  setTimeout(() => ($('live').textContent = t), 20);
};

function label(n) {
  if (n.kind === 'block') return `${n.data.type}${n.data.heading ? `: ${n.data.heading}` : ''}`;
  return n.label || n.kind;
}

function edit(fn, announce) {
  try {
    hist = H.commit(hist, fn(page()));
  } catch (e) {
    say(`Not allowed: ${e.message}`);
    $('save-state').textContent = `Not allowed: ${e.message}`;
    return false;
  }
  if (announce) say(announce);
  refresh(true);
  return true;
}

function visibleOrder() {
  const out = [];
  const walk = (list, depth) =>
    list.forEach((n) => {
      out.push(n);
      if (n.children) walk(n.children, depth + 1);
    });
  walk(page().blocks, 1);
  return out;
}

function renderTree() {
  const root = $('tree');
  root.textContent = '';
  const build = (list, ul, level) => {
    list.forEach((n, i) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'none');
      const item = document.createElement('div');
      item.setAttribute('role', 'treeitem');
      item.setAttribute('aria-level', String(level));
      item.setAttribute('aria-posinset', String(i + 1));
      item.setAttribute('aria-setsize', String(list.length));
      item.setAttribute('aria-selected', String(n.id === selected));
      item.dataset.id = n.id;
      if (n.hidden) item.dataset.hidden = 'true';
      item.tabIndex = n.id === selected ? 0 : -1;
      item.draggable = true;
      const k = document.createElement('span');
      k.className = 'kind';
      k.textContent = n.kind;
      item.append(k, document.createTextNode(label(n) + (n.hidden ? ' (hidden)' : '')));
      li.append(item);
      if (n.children?.length) {
        const sub = document.createElement('ul');
        sub.setAttribute('role', 'group');
        build(n.children, sub, level + 1);
        li.append(sub);
      }
      ul.append(li);
    });
  };
  build(page().blocks, root, 1);
  if (!selected || !M.findNode(page(), selected)) {
    const first = root.querySelector('[role=treeitem]');
    if (first) first.tabIndex = 0;
  }
}

function field(parent, name, value, onChange) {
  const wrap = document.createElement('div');
  wrap.className = 'field';
  const id = `f-${name}`;
  const lab = document.createElement('label');
  lab.htmlFor = id;
  lab.textContent = name;
  let input;
  if (typeof value === 'boolean') {
    input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = value;
    input.onchange = () => onChange(input.checked);
  } else if (typeof value === 'string') {
    input =
      value.length > 60 || value.includes('\n')
        ? document.createElement('textarea')
        : document.createElement('input');
    input.value = value;
    input.onchange = () => onChange(input.value);
  } else {
    input = document.createElement('textarea');
    input.value = JSON.stringify(value, null, 2);
    input.onchange = () => {
      try {
        onChange(JSON.parse(input.value));
      } catch {
        say(`${name}: not valid JSON`);
        input.classList.add('err');
      }
    };
  }
  input.id = id;
  wrap.append(lab, input);
  parent.append(wrap);
}

function renderInspector() {
  const box = $('inspector');
  box.textContent = '';
  const f = selected && M.findNode(page(), selected);
  if (!f) {
    box.textContent = 'Select a node in the outline.';
    return;
  }
  const n = f.node;
  const idp = document.createElement('p');
  idp.className = 'hint';
  idp.textContent = `${n.kind} ${n.id}`;
  box.append(idp);
  if (n.kind === 'block') {
    for (const [k, v] of Object.entries(n.data)) {
      if (k === 'type') continue;
      field(box, k, v, (val) => edit((p) => M.updateNode(p, n.id, { [k]: val }), `${k} updated`));
    }
  } else {
    field(box, 'label', n.label ?? '', (val) =>
      edit((p) => M.updateNode(p, n.id, { label: val }), 'label updated'),
    );
  }
}

function renderPageFields() {
  const box = $('page-fields');
  box.textContent = '';
  field(box, 'title', page().title, (v) =>
    edit((p) => M.updatePage(p, { title: v }), 'title updated'),
  );
  const wrap = document.createElement('div');
  wrap.className = 'field';
  const lab = document.createElement('label');
  lab.htmlFor = 'pg-status';
  lab.textContent = 'status (approved is the only status a site build may publish)';
  const sel = document.createElement('select');
  sel.id = 'pg-status';
  for (const s of M.PAGE_STATUSES) sel.add(new Option(s, s, false, s === page().status));
  sel.onchange = () => edit((p) => M.updatePage(p, { status: sel.value }), `status ${sel.value}`);
  wrap.append(lab, sel);
  box.append(wrap);
  const slug = document.createElement('p');
  slug.className = 'hint';
  slug.textContent = `slug: ${page().slug}. Revision ${page().revision}. Problems: ${M.validate(page()).join('; ') || 'none'}`;
  box.append(slug);
}

function renderRevs() {
  const sel = $('rev-list');
  sel.textContent = '';
  for (const r of [...revs].reverse())
    sel.add(new Option(`r${r.revision} ${r.savedAt.slice(11, 19)} ${r.note}`, String(r.revision)));
}

let lastBody = '';
function renderPreview() {
  const body = renderPreviewBody(page());
  const frame = $('frame');
  frame.style.width = `${width}px`;
  const avail = $('stage').clientWidth || width;
  const scale = Math.min(1, avail / width);
  frame.style.transform = `scale(${scale})`;
  if (body === lastBody && frame.srcdoc) return;
  lastBody = body;
  frame.srcdoc = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="${location.origin}/css/base.css"><link rel="stylesheet" href="${location.origin}/css/blocks.css"></head><body>${body || '<p style="padding:2rem">Empty page. Add a section or block.</p>'}</body></html>`;
}

function refresh(save) {
  renderTree();
  renderInspector();
  renderPageFields();
  renderPreview();
  $('btn-undo').disabled = !H.canUndo(hist);
  $('btn-redo').disabled = !H.canRedo(hist);
  if (selected) $('tree').querySelector(`[data-id="${selected}"]`)?.focus({ preventScroll: false });
  if (save) scheduleSave();
}

function scheduleSave() {
  $('save-state').textContent = 'Unsaved changes';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 600);
}

async function save(note = 'autosave') {
  const out = H.saveRevision(
    revs.filter((r) => r.note !== 'autosave' || r !== revs[revs.length - 1]),
    page(),
    new Date().toISOString(),
    note,
  );
  // Autosave keeps one rolling autosave revision at the end; named saves and restores are permanent.
  revs = out.list;
  hist = { ...hist, present: out.page };
  await persist();
}

async function persist() {
  const res = await fetch(`/api/drafts/${page().slug}`, {
    method: 'PUT',
    body: JSON.stringify({ page: page(), revisions: revs }),
  });
  $('save-state').textContent = res.ok
    ? `Saved to private-drafts/${page().slug}.json (revision ${page().revision})`
    : 'Save failed';
  renderRevs();
}

async function openDraft(slug) {
  const res = await fetch(`/api/drafts/${slug}`);
  if (!res.ok) return say('Could not open that draft');
  const data = await res.json();
  const problems = M.validate(data.page);
  if (problems.length) return say(`Draft is not valid: ${problems[0]}`);
  hist = H.createHistory(data.page);
  revs = data.revisions;
  selected = null;
  $('work').hidden = false;
  renderRevs();
  refresh(false);
  $('save-state').textContent = `Opened ${slug}`;
}

async function listDrafts() {
  const { slugs } = await (await fetch('/api/drafts')).json();
  const sel = $('draft-list');
  sel.textContent = '';
  slugs.forEach((s) => sel.add(new Option(s, s)));
}

// ---- actions -------------------------------------------------------------------------------------------------
function targetParentFor(kind) {
  // Where a new node of `kind` goes, from the selection; null parent = top level.
  const sel = selected && M.findNode(page(), selected);
  if (!sel) return { parent: null, index: undefined };
  let cur = sel;
  while (cur) {
    const parentKind = cur.node.kind;
    if (M.canContain(parentKind, kind)) return { parent: cur.node.id, index: undefined };
    const up = cur.parent && M.findNode(page(), cur.parent.id);
    if (M.canContain(cur.parent ? cur.parent.kind : 'page', kind))
      return { parent: cur.parent ? cur.parent.id : null, index: cur.index + 1 };
    cur = up;
  }
  return { parent: null, index: undefined };
}

function add(kind, data) {
  const node = M.createNode(kind, data);
  const { parent, index } = targetParentFor(kind);
  if (edit((p) => M.addNode(p, parent, node, index), `${kind} added`)) {
    selected = node.id;
    refresh(false);
  }
}

function withSel(fn) {
  if (selected && M.findNode(page(), selected)) fn(M.findNode(page(), selected));
  else say('Select a node first');
}

function moveBy(delta) {
  withSel((f) => {
    const sibs = f.parent ? f.parent.children.length : page().blocks.length;
    const to = f.index + delta;
    if (to < 0 || to >= sibs) return say('Already at the edge');
    edit(
      (p) => M.moveNode(p, f.node.id, f.parent ? f.parent.id : null, to),
      `Moved to position ${to + 1} of ${sibs}`,
    );
  });
}
function del() {
  withSel((f) => {
    const flat = visibleOrder();
    const i = flat.findIndex((n) => n.id === f.node.id);
    if (edit((p) => M.removeNode(p, f.node.id), `${label(f.node)} deleted`)) {
      selected = (flat[i + 1] ?? flat[i - 1])?.id ?? null;
      if (selected === f.node.id) selected = null;
      refresh(false);
    }
  });
}
function dup() {
  withSel((f) => {
    let newId;
    if (
      edit(
        (p) => {
          const r = M.duplicateNode(p, f.node.id);
          newId = r.id;
          return r.page;
        },
        `${label(f.node)} duplicated`,
      )
    ) {
      selected = newId;
      refresh(false);
    }
  });
}
function hide() {
  withSel((f) =>
    edit((p) => M.setHidden(p, f.node.id, !f.node.hidden), f.node.hidden ? 'shown' : 'hidden'),
  );
}
function undo() {
  if (H.canUndo(hist)) {
    hist = H.undo(hist);
    say('Undone');
    refresh(true);
  }
}
function redo() {
  if (H.canRedo(hist)) {
    hist = H.redo(hist);
    say('Redone');
    refresh(true);
  }
}

// ---- wiring ----------------------------------------------------------------------------------------------------
for (const t of M.BLOCK_TYPES) if (DEFAULTS[t]) $('block-type').add(new Option(t, t));
$('add-section').onclick = () => add('section');
$('add-columns').onclick = () => add('columns');
$('add-block').onclick = () => add('block', structuredClone(DEFAULTS[$('block-type').value]));
$('btn-up').onclick = () => moveBy(-1);
$('btn-down').onclick = () => moveBy(1);
$('btn-dup').onclick = dup;
$('btn-hide').onclick = hide;
$('btn-del').onclick = del;
$('btn-undo').onclick = undo;
$('btn-redo').onclick = redo;
$('rev-save').onclick = () => save($('rev-note').value || 'saved');
$('rev-restore').onclick = async () => {
  const n = Number($('rev-list').value);
  if (!n) return;
  const out = H.restoreRevision(revs, n, new Date().toISOString());
  revs = out.list;
  hist = H.commit(hist, out.page);
  selected = null;
  say(`Restored revision ${n} as revision ${out.page.revision}`);
  refresh(false);
  await persist().catch(() => {});
};
$('open-btn').onclick = () => $('draft-list').value && openDraft($('draft-list').value);
$('new-btn').onclick = async () => {
  const slug = $('new-slug').value.trim();
  const title = $('new-title').value.trim();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !title)
    return say('Give a lowercase slug and a title');
  hist = H.createHistory(M.createPage({ slug, title }));
  revs = [];
  selected = null;
  $('work').hidden = false;
  refresh(false);
  await save('created');
  listDrafts();
};
document.querySelectorAll('[data-w]').forEach((b) => {
  b.onclick = () => {
    width = Number(b.dataset.w);
    document
      .querySelectorAll('[data-w]')
      .forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    renderPreview();
    say(`Preview ${width} pixels wide`);
  };
});

$('tree').addEventListener('click', (e) => {
  const it = e.target.closest('[role=treeitem]');
  if (it) {
    selected = it.dataset.id;
    refresh(false);
  }
});
$('tree').addEventListener('keydown', (e) => {
  const it = e.target.closest('[role=treeitem]');
  if (!it) return;
  const flat = visibleOrder();
  const i = flat.findIndex((n) => n.id === it.dataset.id);
  selected = it.dataset.id;
  if (e.altKey && e.key === 'ArrowUp') {
    e.preventDefault();
    moveBy(-1);
  } else if (e.altKey && e.key === 'ArrowDown') {
    e.preventDefault();
    moveBy(1);
  } else if (e.key === 'ArrowDown' && flat[i + 1]) {
    e.preventDefault();
    selected = flat[i + 1].id;
    refresh(false);
  } else if (e.key === 'ArrowUp' && flat[i - 1]) {
    e.preventDefault();
    selected = flat[i - 1].id;
    refresh(false);
  } else if (e.key === 'Delete') {
    e.preventDefault();
    del();
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
    e.preventDefault();
    dup();
  } else if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    hide();
  }
});
document.addEventListener('keydown', (e) => {
  if (!hist || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return;
  if (e.target.matches('input, textarea')) return;
  e.preventDefault();
  e.shiftKey ? redo() : undo();
});

// Pointer drag and drop: before / after / inside, checked by the model's own rules.
let dragId = null;
$('tree').addEventListener('dragstart', (e) => {
  const it = e.target.closest('[role=treeitem]');
  if (it) {
    dragId = it.dataset.id;
    e.dataTransfer.setData('text/plain', dragId);
  }
});
function zone(e, it) {
  const r = it.getBoundingClientRect();
  const y = (e.clientY - r.top) / r.height;
  const f = M.findNode(page(), it.dataset.id);
  const container = f && f.node.kind !== 'block';
  return y < 0.25 ? 'before' : y > 0.75 || !container ? 'after' : 'inside';
}
$('tree').addEventListener('dragover', (e) => {
  const it = e.target.closest('[role=treeitem]');
  if (!it || !dragId) return;
  e.preventDefault();
  $('tree')
    .querySelectorAll('.drop-before,.drop-after,.drop-inside')
    .forEach((x) => x.classList.remove('drop-before', 'drop-after', 'drop-inside'));
  it.classList.add(`drop-${zone(e, it)}`);
});
$('tree').addEventListener('drop', (e) => {
  const it = e.target.closest('[role=treeitem]');
  if (!it || !dragId) return;
  e.preventDefault();
  const z = zone(e, it);
  const t = M.findNode(page(), it.dataset.id);
  const id = dragId;
  dragId = null;
  if (!t || id === t.node.id) return refresh(false);
  const cur = M.findNode(page(), id);
  if (z === 'inside')
    edit((p) => M.moveNode(p, id, t.node.id, (t.node.children ?? []).length), 'Moved inside');
  else {
    const parentId = t.parent ? t.parent.id : null;
    let idx = z === 'before' ? t.index : t.index + 1;
    if (cur && (cur.parent ? cur.parent.id : null) === parentId && cur.index < idx) idx -= 1;
    edit((p) => M.moveNode(p, id, parentId, idx), `Moved ${z}`);
  }
  selected = id;
  refresh(false);
});
$('tree').addEventListener('dragend', () => {
  dragId = null;
  $('tree')
    .querySelectorAll('.drop-before,.drop-after,.drop-inside')
    .forEach((x) => x.classList.remove('drop-before', 'drop-after', 'drop-inside'));
});

listDrafts();
