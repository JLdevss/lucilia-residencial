import { animar } from './animar';

const form = document.querySelector<HTMLFormElement>('#agenda')!;
const bar = document.querySelector<HTMLElement>('.r-bar');
const dialog = document.querySelector<HTMLDialogElement>('#reserva-painel')!;
const guests = dialog.querySelector<HTMLButtonElement>('.r-guests')!;
const guestPanel = dialog.querySelector<HTMLElement>('#r-guests-edit')!;
const picker = dialog.querySelector<HTMLElement>('.r-picker')!;
const apply = dialog.querySelector<HTMLButtonElement>('.r-apply')!;
const error = form.querySelector('.r-error')!;
const getField = (name: string) => form.elements.namedItem(name) as HTMLInputElement;

picker.append(form.querySelector('.r-calendar')!.cloneNode(true));
guestPanel.append(form.querySelector('.r-counters')!.cloneNode(true));

// Datas civis em UTC para que fuso e horário de verão não alterem as diárias.
const day = 86400000;
function today() {
  const [d, m, y] = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }).split('/').map(Number);
  return Date.UTC(y, m - 1, d);
}
const monthStart = (time: number, delta = 0) => {
  const date = new Date(time);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + delta, 1);
};
const iso = (time: number) => time ? new Date(time).toISOString().slice(0, 10) : '';
const formatter = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-BR', { ...opts, timeZone: 'UTC' });
const long = formatter({ dateStyle: 'full' });
const month = formatter({ month: 'long' });
const shortMonth = formatter({ month: 'short' });
const heading = formatter({ month: 'long', year: 'numeric' });
const upper = (s: string) => s[0].toUpperCase() + s.slice(1);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const dateLabel = (t: number) => `${new Date(t).getUTCDate()} ${shortMonth.format(t).replace('.', '')} ${new Date(t).getUTCFullYear()}`;
const numeric = (t: number) => iso(t).split('-').reverse().join('/');

type Mode = 'novo' | 'entrada' | 'saida';
type Dates = { start: number; end: number; cursor: number; mode: Mode };
const empty = (): Dates => ({ start: 0, end: 0, cursor: today(), mode: 'novo' });
const stay = empty();
const draft = empty();
const nights = (s: Dates) => plural((s.end - s.start) / day, 'noite', 'noites');
function range(s: Dates) {
  if (!s.start) return 'Escolha a entrada';
  if (!s.end) return 'Escolha a saída';
  if (monthStart(s.start) !== monthStart(s.end)) {
    return [s.start, s.end].map(t => `${new Date(t).getUTCDate()} ${shortMonth.format(t).replace('.', '')}`).join(' a ');
  }
  return `${new Date(s.start).getUTCDate()} a ${new Date(s.end).getUTCDate()} de ${month.format(s.start)}`;
}

function counters(root: HTMLElement) {
  return [...root.querySelectorAll<HTMLInputElement>('.r-counter input')];
}
function counts(root: HTMLElement) {
  const [adults, ...kids] = counters(root).map(input => Number(input.value));
  const children = kids.reduce((a, b) => a + b, 0);
  return { adults, children, label: children ? `${adults + children} hóspedes` : plural(adults, 'adulto', 'adultos') };
}
function refreshCounters(root: HTMLElement) {
  counters(root).forEach(input => {
    (input.previousElementSibling as HTMLButtonElement).disabled = +input.value <= +input.min;
    (input.nextElementSibling as HTMLButtonElement).disabled = +input.value >= +input.max;
  });
}
function copyGuests(from: HTMLElement, to: HTMLElement) {
  const origin = counters(from);
  counters(to).forEach((input, i) => input.value = origin[i].value);
  refreshCounters(to);
}

function message() {
  const { adults, children } = counts(form);
  const lines = ['Olá! Vim pelo site e gostaria de consultar disponibilidade e valores no Lucília Residencial.', ''];
  if (stay.start) lines.push(`📅 Entrada: ${numeric(stay.start)}`);
  if (stay.end) lines.push(`📅 Saída: ${numeric(stay.end)}`, `🌙 ${nights(stay)}`);
  lines.push(`👥 ${plural(adults, 'adulto', 'adultos')}` + (children ? ' e ' + plural(children, 'criança', 'crianças') : ''));
  for (const input of counters(form).slice(1)) {
    if (+input.value) lines.push(`   • ${input.getAttribute('aria-label')}: ${input.value}`);
  }
  lines.push('🏠 Apartamento: ' + getField('apto').value);
  const name = getField('nome').value.trim();
  const notes = getField('obs').value.trim();
  if (name) lines.push('🙋 Nome: ' + name);
  if (notes) lines.push('📝 Obs.: ' + notes);
  return lines.join('\n');
}
function preview() {
  form.querySelector('pre')!.textContent = message();
}
function updateBar() {
  if (!bar) return;
  const { label, children } = counts(form);
  bar.querySelector('[data-count]')!.textContent = label;
  bar.querySelector('.r-party')!.classList.toggle('r-family', children > 0);
  bar.querySelectorAll<HTMLElement>('.r-undated, [data-empty]').forEach(el => el.hidden = !!stay.end);
  bar.querySelectorAll<HTMLElement>('.r-stay, .r-duration').forEach(el => el.hidden = !stay.end);
  if (!stay.end) return;
  bar.querySelectorAll('.r-date').forEach((el, i) => {
    const t = i === 0 ? stay.start : stay.end;
    el.querySelector('b')!.textContent = iso(t).slice(-2);
    const name = upper(month.format(t));
    el.querySelector('[data-month]')!.textContent = name;
    el.classList.toggle('r-long', name.length > 7);
    el.querySelector('small')!.textContent = String(new Date(t).getUTCFullYear());
  });
  bar.querySelectorAll('[data-length]').forEach(el => el.textContent = nights(stay));
}
function summary(root: HTMLElement, s: Dates) {
  if (root === dialog) {
    dialog.querySelector('.r-range em')!.textContent = range(s);
    dialog.querySelector('[data-length]')!.textContent = s.end ? nights(s) : '';
    dialog.querySelector('[data-count]')!.textContent = counts(dialog).label;
    apply.disabled = !s.end && !picker.hidden;
    return;
  }
  getField('entrada').value = iso(s.start);
  getField('saida').value = iso(s.end);
  form.querySelectorAll<HTMLButtonElement>('[data-edit]').forEach((button, i) => {
    const t = i ? s.end : s.start;
    button.querySelector('b')!.textContent = t ? dateLabel(t) : 'Escolha o dia';
    button.setAttribute('aria-pressed', String(s.mode === button.dataset.edit || (!i && !s.start)));
  });
  form.querySelector('[data-length]')!.textContent = s.end ? nights(s) : range(s);
  form.querySelector<HTMLButtonElement>('[data-clear]')!.hidden = !s.start;
  preview();
  updateBar();
}

function calendar(root: HTMLElement, state: Dates) {
  const grid = root.querySelector<HTMLElement>('.r-days')!;
  const previous = root.querySelector<HTMLButtonElement>('[data-nav="-1"]')!;
  const monthName = root.querySelector('.r-month span')!;
  function draw(focus = false) {
    const min = today();
    if (state.start && state.start < min) Object.assign(state, empty());
    state.cursor = Math.max(state.cursor, min);
    const first = monthStart(state.cursor);
    const next = monthStart(first, 1);
    monthName.textContent = upper(heading.format(first));
    previous.disabled = first <= monthStart(min);
    const start = first - new Date(first).getUTCDay() * day;
    const fragment = document.createDocumentFragment();
    for (let t = start; t < start + 42 * day; t += day) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const number = document.createElement('span');
      number.textContent = String(new Date(t).getUTCDate());
      btn.append(number);
      btn.dataset.iso = iso(t);
      btn.tabIndex = t === state.cursor ? 0 : -1;
      btn.disabled = t < min;
      if (t === min) btn.setAttribute('aria-current', 'date');
      if (t < first || t >= next) btn.classList.add('r-adjacent');
      const edge = t === state.start ? 'entrada' : t === state.end ? 'saída' : '';
      btn.setAttribute('aria-label', long.format(t) + (edge ? ', ' + edge : ''));
      btn.setAttribute('aria-pressed', String(!!edge));
      if (state.end && t >= state.start && t <= state.end) {
        btn.classList.add(t === state.start ? 'r-first' : t === state.end ? 'r-last' : 'r-mid');
      }
      fragment.append(btn);
    }
    grid.replaceChildren(fragment);
    summary(root, state);
    if (focus) grid.querySelector<HTMLButtonElement>('[tabindex="0"]')!.focus({ preventScroll: true });
  }
  function move(n: number) {
    const first = monthStart(state.cursor, n);
    const target = first + (new Date(state.cursor).getUTCDate() - 1) * day;
    return Math.min(target, monthStart(first, 1) - day);
  }
  root.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach(btn => btn.addEventListener('click', event => {
    const sentido = Number(btn.dataset.nav);
    state.cursor = move(sentido);
    draw();
    if (event.detail) {
      animar(monthName, 'translateX(' + sentido * 12 + 'px)');
      animar(grid, 'translateX(' + sentido * 18 + 'px)', 250);
    }
  }));
  grid.addEventListener('keydown', event => {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (event.key in step) state.cursor += step[event.key] * day;
    else if (event.key === 'PageUp' || event.key === 'PageDown') state.cursor = move(event.key === 'PageUp' ? -1 : 1);
    else return;
    event.preventDefault();
    draw(true);
    grid.querySelector<HTMLButtonElement>('[tabindex="0"]')!.scrollIntoView({block:'nearest'});
  });
  grid.addEventListener('click', event => {
    const button = (event.target as Element).closest('button');
    if (!button?.dataset.iso || button.disabled) return;
    const t = Date.parse(button.dataset.iso);
    if (t < today()) return draw(true);
    if (state.mode === 'saida' && state.start && t > state.start) {
      state.end = t;
    } else {
      state.start = t;
      if (state.mode !== 'entrada' || state.end <= t) state.end = 0;
    }
    state.mode = state.end ? 'novo' : 'saida';
    state.cursor = t;
    error.textContent = '';
    draw(true);
    if (event.detail) animar(grid.querySelector('[tabindex="0"] span')!, 'scale(.90)');
  });
  root.querySelectorAll<HTMLButtonElement>('[data-step]').forEach(button => {
    button.addEventListener('click', event => {
      const input = button.parentElement!.querySelector('input')!;
      input.value = String(Math.max(+input.min, Math.min(+input.max, +input.value + Number(button.dataset.step))));
      refreshCounters(root);
      summary(root, state);
      if (event.detail) animar(input, 'translateY(' + Number(button.dataset.step) * 6 + 'px)', 160);
    });
  });
  refreshCounters(root);
  return draw;
}

const renderForm = calendar(form, stay);
const renderDialog = calendar(dialog, draft);
form.querySelectorAll<HTMLButtonElement>('[data-edit]').forEach(button => {
  button.addEventListener('click', () => {
    stay.mode = button.dataset.edit === 'saida' && stay.start ? 'saida' : 'entrada';
    stay.cursor = (stay.mode === 'saida' && stay.end) || stay.start || today();
    renderForm(true);
  });
});
form.querySelector('[data-clear]')!.addEventListener('click', () => {
  Object.assign(stay, empty());
  error.textContent = '';
  renderForm(true);
});
function expandGuests(open: boolean) {
  guestPanel.hidden = !open;
  guests.setAttribute('aria-expanded', String(open));
}
guests.addEventListener('click', () => {
  expandGuests(guestPanel.hidden);
  if (!guestPanel.hidden) {
    animar(guestPanel, 'translateY(-8px)');
    apply.scrollIntoView({ block: 'nearest' });
  }
});
function openDialog(mode: string) {
  const party = mode === 'pessoas';
  Object.assign(draft, stay);
  copyGuests(form, dialog);
  picker.hidden = party;
  guests.hidden = party;
  dialog.querySelector<HTMLElement>('.r-range')!.hidden = party;
  expandGuests(party);
  dialog.querySelector('#r-question')!.textContent = party ? 'Quem vem com você?' : 'Quando você vem?';
  apply.querySelector('span')!.textContent = party ? 'Aplicar hóspedes' : 'Aplicar datas';
  if (mode === 'entrada' || mode === 'saida') draft.mode = mode;
  draft.cursor = (mode === 'saida' && draft.end) || draft.start || today();
  renderDialog();
  dialog.showModal();
  dialog.scrollTop = 0;
  dialog.querySelector<HTMLElement>('#r-question')!.focus({preventScroll: true});
}
bar?.querySelectorAll<HTMLButtonElement>('[data-open]').forEach(button =>
  button.addEventListener('click', () => openDialog(button.dataset.open!)));
bar?.querySelector('.r-price')?.addEventListener('click', event => {
  if (stay.end) return;
  event.preventDefault();
  openDialog('datas');
});
dialog.querySelector('.r-close')!.addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
apply.addEventListener('click', () => {
  if (!picker.hidden) Object.assign(stay, draft);
  copyGuests(dialog, form);
  error.textContent = '';
  dialog.close();
  renderForm();
  if (stay.end && !picker.hidden) bar?.querySelector<HTMLElement>('.r-price')?.focus({preventScroll: true});
});
document.querySelectorAll<HTMLElement>('[data-apto]').forEach(link => link.addEventListener('click', () => {
  const option = [...form.querySelectorAll<HTMLInputElement>('[data-type]')].find(radio => radio.dataset.type === link.dataset.apto);
  if (option) option.checked = true;
  preview();
}));
form.addEventListener('input', preview);
form.addEventListener('submit', event => {
  event.preventDefault();
  renderForm();
  if (!stay.end) {
    error.textContent = stay.start ? 'Escolha o dia da saída no calendário.' : 'Escolha os dias de entrada e saída no calendário.';
    form.querySelector<HTMLButtonElement>('.r-days [tabindex="0"]')!.focus();
    return;
  }
  const url = new URL(form.dataset.whatsapp!);
  url.searchParams.set('text', message());
  window.open(url.href, '_blank', 'noopener');
});
renderForm();
form.querySelector<HTMLButtonElement>('.r-submit')!.disabled = false;
