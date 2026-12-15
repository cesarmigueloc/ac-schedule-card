/* AC Schedule Card - weekly on/off programs for a climate entity, stored in a schedule helper.
 * MIT License */
(function () {
const VERSION = '2.1.0';
if (customElements.get('ac-schedule-card')) return;

const I18N = {
  en: {
    title: 'SCHEDULE', days: 'DAYS', start: 'START', off_after: 'DURATION', temp: 'TEMPERATURE',
    mode: 'MODE', fan: 'FAN', save: 'Save', cancel: 'Cancel', del: 'Delete', confirm: 'Confirm?', add: '+ Add program',
    paused: 'Paused', pick_day: 'Pick at least one day.', no_read: 'Could not read the schedule.',
    no_save: 'Could not save.', not_found: 'Schedule helper not found.', admin: 'Only an administrator can change the schedule.',
    setup: 'Pick an air conditioner and a schedule helper in the card editor.',
    create: 'Create schedule', new_name: '{n} schedule', no_create: 'Could not create the schedule.',
    f_entity: 'Air conditioner', f_schedule: 'Schedule helper', f_pause: 'Pause entities (optional)', f_title: 'Title (optional)',
    h_schedule: 'An empty schedule helper for this AC only. The card writes its blocks.',
    h_pause: 'Shows "Paused" when any of these is on or armed_vacation. Only a notice: the blueprint does the pausing.',
    overlap: 'Overlaps another program', unavailable: 'Entity unavailable', start_time: 'Start time', duration: 'Duration',
    lower: 'Lower', raise: 'Raise', program_at: 'Program at', every: 'Every day', weekdays: 'Mon to Fri', weekend: 'Weekend',
    day_short: ['M', 'T', 'W', 'T', 'F', 'S', 'S'], day_name: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    modes: { cool: 'Cool', heat: 'Heat', dry: 'Dry', fan_only: 'Fan', auto: 'Auto', heat_cool: 'Auto' },
    fans: { auto: 'Auto', low: 'Low', medium: 'Medium', high: 'High', diffuse: 'Diffuse', low_mid: 'Low-mid', mid_high: 'Mid-high' },
    timer: 'TIMER', f_timer: 'Timer helper', h_timer: 'The timer the AC Schedule blueprint uses for this AC. The blueprint turns the AC off when it finishes.',
    timer_setup: 'Pick an air conditioner and a timer helper in the card editor.', run_for: 'Run for', cancel_timer: 'Cancel timer', no_start: 'Could not start the timer.',
  },
  pt: {
    title: 'PROGRAMAÇÃO', days: 'DIAS', start: 'INÍCIO', off_after: 'DESLIGA APÓS', temp: 'TEMPERATURA',
    mode: 'MODO', fan: 'VELOCIDADE', save: 'Guardar', cancel: 'Cancelar', del: 'Apagar', confirm: 'Confirmar?', add: '+ Adicionar programa',
    paused: 'Em pausa', pick_day: 'Escolhe pelo menos um dia.', no_read: 'Não consegui ler a programação.',
    no_save: 'Não consegui guardar.', not_found: 'Horário não encontrado.', admin: 'Só um administrador pode mudar a programação.',
    setup: 'Escolhe um ar condicionado e um horário no editor do card.',
    create: 'Criar horário', new_name: 'Programação {n}', no_create: 'Não consegui criar o horário.',
    f_entity: 'Ar condicionado', f_schedule: 'Horário', f_pause: 'Entidades de pausa (opcional)', f_title: 'Título (opcional)',
    h_schedule: 'Um horário vazio, só para este AC. O card escreve os blocos.',
    h_pause: 'Mostra "Em pausa" quando alguma estiver on ou armed_vacation. É só um aviso: quem pausa é o blueprint.',
    overlap: 'Sobrepõe-se a outro programa', unavailable: 'Entidade indisponível', start_time: 'Hora de início', duration: 'Duração',
    lower: 'Baixar', raise: 'Subir', program_at: 'Programa das', every: 'Todos os dias', weekdays: 'Seg a Sex', weekend: 'Fim de semana',
    day_short: ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'], day_name: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
    modes: { cool: 'Frio', heat: 'Calor', dry: 'Desumidificar', fan_only: 'Ventilar', auto: 'Auto', heat_cool: 'Auto' },
    fans: { auto: 'Auto', low: 'Baixa', medium: 'Média', high: 'Alta', diffuse: 'Difusa', low_mid: 'Méd-baixa', mid_high: 'Méd-alta' },
    timer: 'TEMPORIZADOR', f_timer: 'Temporizador', h_timer: 'O temporizador que o blueprint AC Schedule usa para este AC. O blueprint desliga o AC quando ele termina.',
    timer_setup: 'Escolhe um ar condicionado e um temporizador no editor do card.', run_for: 'Ligar durante', cancel_timer: 'Cancelar temporizador', no_start: 'Não consegui iniciar o temporizador.',
  },
};
const lang = h => I18N[((h && h.locale && h.locale.language) || 'en').split('-')[0]] || I18N.en;
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const DUR = [15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 480, 600, 720];
const PAUSE_STATES = ['on', 'armed_vacation'];
const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
/* "H:MM:SS" (timer attributes) to seconds. */
const secs = v => String(v || '').split(':').reduce((a, x) => a * 60 + Number(x || 0), 0);
const clock = n => { const p = v => String(v).padStart(2, '0'); return (n >= 3600 ? Math.floor(n / 3600) + ':' : '') + p(Math.floor(n % 3600 / 60)) + ':' + p(n % 60); };
const durT = m => m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : '');

/* Block data written before v2.0.0 used other key names; they are read and rewritten on the next save. */
const LEGACY = { p: 'id', ini: 'start', dur: 'duration', ativo: 'enabled', modo: 'mode', vent: 'fan' };
const norm = x => { const o = {}; for (const k in x) o[LEGACY[k] || k] = x[k]; return o; };
/* A program = all schedule blocks sharing data.id; a block after midnight is the previous day's continuation. */
const progs = sc => {
  const m = new Map();
  DAYS.forEach((d, i) => (sc[d] || []).forEach(b => {
    const x = b.data && norm(b.data);
    if (!x || !x.id) return;
    if (!m.has(x.id)) m.set(x.id, Object.assign({}, x, { days: Array(7).fill(false) }));
    if (b.from.slice(0, 5) === x.start) m.get(x.id).days[i] = true;
  }));
  return [...m.values()].sort((a, b) => a.start < b.start ? -1 : 1);
};
/* Programs back to schedule blocks; blocks without a program id are kept untouched. Throws on overlap. */
const blocks = (sc, list, overlapMsg, dayNames) => {
  const out = DAYS.map(d => (sc[d] || []).filter(b => !b.data || !norm(b.data).id));
  list.forEach(g => {
    const { days, ...data } = g, s = Number(g.start.slice(0, 2)) * 60 + Number(g.start.slice(3, 5)), e = s + g.duration;
    days.forEach((on, i) => {
      if (!on) return;
      out[i].push({ from: hhmm(s) + ':00', to: hhmm(Math.min(e, 1440)) + ':00', data });
      if (e > 1440) out[(i + 1) % 7].push({ from: '00:00:00', to: hhmm(e - 1440) + ':00', data });
    });
  });
  const r = {};
  out.forEach((l, i) => {
    l.sort((a, b) => a.from < b.from ? -1 : 1);
    for (let j = 1; j < l.length; j++) if (l[j].from < l[j - 1].to) throw new Error(overlapMsg + ' (' + dayNames[i] + ', ' + l[j].from.slice(0, 5) + ').');
    r[DAYS[i]] = l;
  });
  return r;
};

/* Patch the DOM in place so focused inputs survive re-renders. */
const morph = (a, b) => {
  const A = [...a.childNodes], B = [...b.childNodes];
  B.forEach((n, i) => {
    const o = A[i];
    if (!o) { a.appendChild(n); return; }
    if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) { a.replaceChild(n, o); return; }
    if (n.nodeType === 3) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return; }
    if (n.nodeType !== 1) return;
    [...o.attributes].forEach(x => { if (!n.hasAttribute(x.name)) o.removeAttribute(x.name); });
    [...n.attributes].forEach(x => { if (o.getAttribute(x.name) !== x.value) o.setAttribute(x.name, x.value); });
    morph(o, n);
  });
  for (let i = B.length; i < A.length; i++) a.removeChild(A[i]);
};

/* Colours come from the theme: no background, border or radius is forced on ha-card. */
const CSS = `<style>
:host{display:block}
.root{container-type:inline-size;padding:var(--ac-schedule-card-padding,14px);color:var(--fg);--fg:var(--primary-text-color);--soft:color-mix(in srgb,var(--fg) 7%,transparent);--line:color-mix(in srgb,var(--fg) 12%,transparent);--r:min(var(--ha-card-border-radius,14px),14px);--ri:min(var(--ha-card-border-radius,12px),12px);--err:color-mix(in srgb,var(--error-color,#db4437) 55%,var(--fg))}
h4{margin:10px 0 7px;text-transform:uppercase;font-size:11px;font-weight:600;letter-spacing:1.2px;opacity:.65}
.fans{display:flex;flex-wrap:wrap;gap:7px}
.fan{padding:7px 13px;border-radius:999px;border:1px solid var(--line);background:var(--soft);color:var(--fg);font:inherit;font-size:12px;font-weight:600;cursor:pointer}
.fan.sel{background:var(--fg);color:var(--card-background-color,#fff);color:hsl(from var(--fg) h s calc((50 - l) * 100))}
.fan:disabled,.sw:disabled{opacity:.35;cursor:default}
.prow{display:flex;align-items:center;gap:10px;padding:4px 12px 4px 4px;margin-bottom:7px;border-radius:var(--r);border:1px solid var(--line);background:var(--soft)}
.pe{flex:1;min-width:0;display:flex;align-items:center;gap:12px;padding:6px 8px;border:0;background:none;color:var(--fg);font:inherit;text-align:left;cursor:pointer}
.pe b{font-size:17px;font-variant-numeric:tabular-nums}.pe span{font-size:13px;font-weight:600}
.pe small{display:block;font-size:11px;font-weight:400;opacity:.7;margin-top:1px}.prow.off .pe{opacity:.45}
.sw{flex:0 0 auto;width:44px;height:26px;padding:0;border-radius:999px;border:1px solid var(--line);background:var(--soft);cursor:pointer;position:relative}
.sw::after{content:"";position:absolute;top:2px;left:2px;width:20px;height:20px;border-radius:50%;background:color-mix(in srgb,var(--fg) 55%,transparent);transition:transform .15s}
.sw[aria-checked=true]{background:var(--success-color,#4ade80)}.sw[aria-checked=true]::after{background:#fff;transform:translateX(18px)}
.ped{padding:4px 12px 12px;border-radius:var(--r);border:1px solid var(--line);background:var(--soft)}
.pdays{display:grid;grid-template-columns:repeat(7,minmax(0,36px));gap:6px}.pday{width:100%;aspect-ratio:1;padding:0}
.p2{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.p2>div{min-width:0}.p2 h4{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.p2 input,.p2 select,.pt{box-sizing:border-box;width:100%;height:38px;padding:0 10px;border-radius:var(--ri);border:1px solid var(--line);background:var(--soft);color:var(--fg);font:inherit;font-size:16px;min-width:0;max-width:100%;margin:0;display:block;-webkit-appearance:none;appearance:none}
.p2 input{line-height:36px}.p2 input::-webkit-date-and-time-value{text-align:left;margin:0;line-height:36px}
.p2 option{background:var(--card-background-color);color:var(--fg)}
.pt{display:flex;align-items:center;justify-content:space-between;padding:0 3px}
.pt button{width:32px;height:32px;border:0;border-radius:var(--ri);background:var(--soft);color:var(--fg);font:inherit;font-size:18px;cursor:pointer}
.pact{display:flex;gap:7px;margin-top:14px;padding-top:12px;border-top:1px solid var(--line)}.pact .del{margin-left:auto;color:var(--err)}
.perr{margin:8px 0 0;font-size:12px;color:var(--err)}.pnote{margin:0 0 8px;font-size:12px;color:color-mix(in srgb,var(--warning-color,#ffa600) 70%,var(--fg))}
@container (max-width:420px){.p2{grid-template-columns:repeat(2,minmax(0,1fr))}.p2>div:last-child{grid-column:span 2}}
@container (max-width:280px){.p2{grid-template-columns:minmax(0,1fr)}.p2>div:last-child{grid-column:auto}}
</style>`;

class AcScheduleCard extends HTMLElement {
  /* New cards get the first climate entity; the schedule is left for the user to pick,
     because the card writes to it and any schedule helper could be someone else's. */
  static getStubConfig(hass) {
    return { entity: Object.keys((hass && hass.states) || {}).find(e => e.startsWith('climate.')) || '', schedule: '' };
  }

  static getConfigElement() { return document.createElement('ac-schedule-card-editor'); }

  /* Visual editor schema, drawn by ha-form in AcScheduleCardEditor. */
  static _form(t) {
    const labels = { entity: t.f_entity, schedule: t.f_schedule, pause_entities: t.f_pause, title: t.f_title };
    const helpers = { schedule: t.h_schedule, pause_entities: t.h_pause };
    return {
      schema: [
        { name: 'entity', required: true, selector: { entity: { filter: { domain: 'climate' } } } },
        { name: 'schedule', required: true, selector: { entity: { filter: { domain: 'schedule' } } } },
        { name: 'pause_entities', selector: { entity: { multiple: true } } },
        { name: 'title', selector: { text: {} } },
      ],
      computeLabel: x => labels[x.name],
      computeHelper: x => helpers[x.name],
    };
  }

  setConfig(c) {
    if (!c) throw new Error('Invalid configuration');
    this._cfg = Object.assign({ pause_entities: [] }, c);
    this._sched = c.schedule ? String(c.schedule).replace(/^schedule\./, '') : '';
    this._schedEnt = 'schedule.' + this._sched;
    this._sig = '';
    if (!this.shadowRoot) {
      const r = this.attachShadow({ mode: 'open' });
      r.addEventListener('click', e => this._click(e));
      r.addEventListener('change', e => {
        const k = e.target.dataset && e.target.dataset.f;
        if (k && this._ed && e.target.value) this._ed[k] = k === 'duration' ? Number(e.target.value) : e.target.value;
      });
    }
    if (this._hass) this.hass = this._hass;
  }

  getCardSize() { return 3; }

  /* HA only pushes a schedule entity update when its state or next event changes, so other cards
     on the page are told after a save, and a card re-reads the schedule whenever it is shown again. */
  connectedCallback() {
    this._onSaved = e => { if (e.detail === this._schedEnt && e._from !== this) this._load(); };
    window.addEventListener('ac-schedule-card-saved', this._onSaved);
    if (this._hass && this._cfg && this._sched) this._load();
  }
  disconnectedCallback() { window.removeEventListener('ac-schedule-card-saved', this._onSaved); }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: 'auto' }; }

  set hass(h) {
    this._hass = h;
    if (!this._cfg) return;
    const sv = (h.states[this._schedEnt] || {}).last_updated;
    if (this._sched && (sv !== this._sv || this._sc === undefined)) { this._sv = sv; this._load(); }
    const s = h.states[this._cfg.entity];
    const sig = JSON.stringify([s && s.state, s && s.attributes.fan_modes, s && s.attributes.hvac_modes, this._paused(), h.locale && h.locale.language]);
    if (sig !== this._sig) { this._sig = sig; this._render(); }
  }

  _t() { return lang(this._hass); }
  _redraw() { this._sig = ''; if (this._hass) this.hass = this._hass; }
  _paused() { return [].concat(this._cfg.pause_entities || []).some(e => { const s = this._hass.states[e]; return s && PAUSE_STATES.includes(s.state); }); }

  /* The websocket API needs the helper's storage id; it equals the object id unless the entity was renamed. */
  async _find() {
    const l = await this._hass.callWS({ type: 'schedule/list' });
    let sc = l.find(x => x.id === this._sched);
    if (!sc) {
      try {
        const e = await this._hass.callWS({ type: 'config/entity_registry/get', entity_id: this._schedEnt });
        sc = l.find(x => x.id === e.unique_id);
      } catch (e) { /* not in registry */ }
    }
    return sc;
  }

  async _load() {
    this._sc = null;
    try { this._sc = await this._find(); if (!this._sc) this._err = this._t().not_found; }
    catch (e) { this._err = this._t().no_read; }
    this._redraw();
  }

  async _save(fn) {
    const t = this._t();
    this._err = ''; this._busy = true; this._redraw();
    try {
      const sc = await this._find();
      if (!sc) throw new Error(t.not_found);
      const n = await this._hass.callWS(Object.assign({ type: 'schedule/update', schedule_id: sc.id, name: sc.name, icon: sc.icon }, blocks(sc, fn(progs(sc)), t.overlap, t.day_name)));
      this._sc = n; this._ed = null;
      window.dispatchEvent(Object.assign(new CustomEvent('ac-schedule-card-saved', { detail: this._schedEnt }), { _from: this }));
    } catch (e) {
      this._err = e.code === 'unauthorized' ? t.admin : e.message || t.no_save;
    }
    this._busy = false; this._redraw();
  }

  _click(e) {
    const b = e.target.closest && e.target.closest('[data-a]');
    if (!b || b.disabled || this._busy) return;
    const k = b.dataset.a, v = b.dataset.v, d = this._ed, t = this._t(), a = this._attrs();
    if (k === 'padd') {
      const modes = this._modes(a), hot = [9, 10, 11, 0, 1, 2, 3].includes(new Date().getMonth()), f = a.fan_modes || [];
      const mode = modes.includes(hot ? 'heat' : 'cool') ? (hot ? 'heat' : 'cool') : modes[0];
      this._ed = { id: 'p' + Date.now().toString(36), isNew: true, start: '07:00', duration: 60, enabled: true, mode,
        temp: this._clamp(hot ? 21 : 24, a), fan: f.includes('auto') ? 'auto' : f[0], days: [1, 1, 1, 1, 1, 0, 0].map(Boolean) };
      this._err = '';
    } else if (k === 'pedit') {
      const g = this._sc && progs(this._sc).find(x => x.id === v);
      if (g) this._ed = g;
      this._err = '';
    } else if (k === 'ptog') {
      this._save(l => l.map(x => x.id === v ? Object.assign(x, { enabled: !x.enabled }) : x));
      return;
    } else if (!d) return;
    else if (k === 'pday') d.days[v] = !d.days[v];
    else if (k === 'pmode') d.mode = v;
    else if (k === 'ptemp') d.temp = this._clamp(d.temp + Number(v) * (a.target_temp_step || 1), a);
    else if (k === 'pfan') d.fan = v;
    else if (k === 'pcancel') { this._ed = null; this._err = ''; }
    else if (k === 'pdel') { if (d.del) { this._save(l => l.filter(x => x.id !== d.id)); return; } d.del = true; }
    else if (k === 'psave') {
      if (!d.days.some(Boolean)) this._err = t.pick_day;
      else { const { isNew, del, ...g } = d; this._save(l => l.filter(x => x.id !== g.id).concat(g)); return; }
    }
    this._redraw();
  }

  _attrs() { const s = this._hass && this._hass.states[this._cfg.entity]; return s ? s.attributes : {}; }
  _modes(a) { return (a.hvac_modes || ['cool', 'heat']).filter(m => m !== 'off'); }
  _clamp(v, a) { const lo = a.min_temp != null ? a.min_temp : 7, hi = a.max_temp != null ? a.max_temp : 35; return Math.max(lo, Math.min(hi, Math.round(v * 10) / 10)); }
  _fmt(v) { return v == null ? '—' : (Math.round(v * 10) / 10).toLocaleString(this._hass.locale && this._hass.locale.language) + '°'; }
  _daysT(d) {
    const t = this._t(), s = d.map(x => x ? 1 : 0).join('');
    return s === '1111111' ? t.every : s === '1111100' ? t.weekdays : s === '0000011' ? t.weekend : t.day_name.filter((x, i) => d[i]).join(', ');
  }

  _render() {
    const r = this.shadowRoot, h = this._hass;
    if (!h || !r) return;
    const t = this._t(), s = h.states[this._cfg.entity];
    const body = !this._cfg.entity || !this._sched ? '<p class="pnote">' + t.setup + '</p>'
      : s ? this._html(s.attributes, t) : '<p class="perr">' + t.unavailable + '</p>';
    this._paint('<div class="root">' + body + '</div>');
  }

  _html(a, t) {
    const sc = this._sc, d = this._ed, er = this._err ? '<p class="perr" role="alert">' + esc(this._err) + '</p>' : '', dis = this._busy ? ' disabled' : '';
    const mT = m => t.modes[m] || m, fT = f => t.fans[f] || t.fans[String(f).toLowerCase()] || f;
    const h = '<h4>' + esc(this._cfg.title || t.title) + '</h4>' + (this._paused() ? '<p class="pnote">' + t.paused + '</p>' : '');
    if (d) {
      const chip = (k, v, x, on) => '<button class="fan' + (on ? ' sel' : '') + '" data-a="' + k + '" data-v="' + esc(v) + '" aria-pressed="' + !!on + '">' + esc(x) + '</button>';
      const du = DUR.includes(d.duration) ? DUR : DUR.concat(d.duration).sort((x, y) => x - y);
      return h + '<div class="ped"><h4>' + t.days + '</h4><div class="pdays">'
        + DAYS.map((x, i) => '<button class="fan pday' + (d.days[i] ? ' sel' : '') + '" data-a="pday" data-v="' + i + '" aria-label="' + t.day_name[i] + '" aria-pressed="' + d.days[i] + '">' + t.day_short[i] + '</button>').join('')
        + '</div><div class="p2"><div><h4>' + t.start + '</h4><input type="time" data-f="start" aria-label="' + t.start_time + '" value="' + esc(d.start) + '"></div>'
        + '<div><h4>' + t.off_after + '</h4><select data-f="duration" aria-label="' + t.duration + '">' + du.map(m => '<option value="' + m + '">' + durT(m) + '</option>').join('') + '</select></div>'
        + '<div><h4>' + t.temp + '</h4><div class="pt"><button data-a="ptemp" data-v="-1" aria-label="' + t.lower + '">−</button><b>' + this._fmt(d.temp) + '</b><button data-a="ptemp" data-v="1" aria-label="' + t.raise + '">+</button></div></div></div>'
        + '<h4>' + t.mode + '</h4><div class="fans">' + this._modes(a).map(m => chip('pmode', m, mT(m), d.mode === m)).join('') + '</div>'
        + ((a.fan_modes || []).length ? '<h4>' + t.fan + '</h4><div class="fans">' + a.fan_modes.map(f => chip('pfan', f, fT(f), d.fan === f)).join('') + '</div>' : '')
        + er + '<div class="pact"><button class="fan sel" data-a="psave"' + dis + '>' + t.save + '</button><button class="fan" data-a="pcancel"' + dis + '>' + t.cancel + '</button>'
        + (d.isNew ? '' : '<button class="fan del" data-a="pdel"' + dis + '>' + (d.del ? t.confirm : t.del) + '</button>') + '</div></div>';
    }
    return h + (sc ? progs(sc).map(g => '<div class="prow' + (g.enabled ? '' : ' off') + '"><button class="pe" data-a="pedit" data-v="' + esc(g.id) + '"><b>' + esc(g.start) + '</b><span>'
      + esc(mT(g.mode) + ' ' + this._fmt(g.temp) + (g.fan ? ' · ' + fT(g.fan) : '') + ' · ' + durT(g.duration)) + '<small>' + esc(this._daysT(g.days)) + '</small></span></button>'
      + '<button class="sw" role="switch" aria-checked="' + !!g.enabled + '" aria-label="' + t.program_at + ' ' + esc(g.start) + '" data-a="ptog" data-v="' + esc(g.id) + '"' + dis + '></button></div>').join('') : '')
      + er + (sc ? '<button class="fan" data-a="padd">' + t.add + '</button>' : '');
  }

  _paint(html) {
    const r = this.shadowRoot, hc = r.querySelector('ha-card');
    if (!hc) r.innerHTML = CSS + '<ha-card>' + html + '</ha-card>';
    else { const tp = document.createElement('template'); tp.innerHTML = html; morph(hc, tp.content); }
    if (this._ed) r.querySelectorAll('[data-f]').forEach(el => {
      const v = String(this._ed[el.dataset.f]);
      if (el.value !== v && (el.localName === 'select' || r.activeElement !== el)) el.value = v;
    });
  }
}

/* Timer card: run the AC for a fixed time. It turns the AC on if it is off and starts the timer helper;
   the AC Schedule blueprint turns the AC off when the timer finishes, so the browser can be closed. */
class AcTimerCard extends HTMLElement {
  static getStubConfig(hass) {
    const ids = Object.keys((hass && hass.states) || {});
    return { entity: ids.find(e => e.startsWith('climate.')) || '', timer: ids.find(e => e.startsWith('timer.')) || '' };
  }
  static getConfigElement() { return document.createElement('ac-timer-card-editor'); }
  static _form(t) {
    const labels = { entity: t.f_entity, timer: t.f_timer, title: t.f_title };
    return {
      schema: [
        { name: 'entity', required: true, selector: { entity: { filter: { domain: 'climate' } } } },
        { name: 'timer', required: true, selector: { entity: { filter: { domain: 'timer' } } } },
        { name: 'title', selector: { text: {} } },
      ],
      computeLabel: x => labels[x.name],
      computeHelper: x => x.name === 'timer' ? t.h_timer : undefined,
    };
  }

  setConfig(c) {
    if (!c) throw new Error('Invalid configuration');
    const d = [].concat(c.durations || [15, 30, 60]).map(Number).filter(m => m > 0);
    if (!d.length) throw new Error('durations must list minutes, for example [15, 30, 60]');
    this._cfg = Object.assign({}, c, { durations: d });
    this._sig = '';
    if (!this.shadowRoot) {
      this.attachShadow({ mode: 'open' }).addEventListener('click', e => this._click(e));
    }
    if (this._hass) this.hass = this._hass;
  }
  getCardSize() { return 2; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: 'auto' }; }
  connectedCallback() { this._iv = setInterval(() => this._tick(), 1000); }
  disconnectedCallback() { clearInterval(this._iv); }

  set hass(h) {
    this._hass = h;
    if (!this._cfg) return;
    const s = h.states[this._cfg.entity], tm = h.states[this._cfg.timer];
    const sig = JSON.stringify([s && s.state, tm && tm.state, tm && tm.attributes, this._err, h.locale && h.locale.language]);
    if (sig !== this._sig) { this._sig = sig; this._render(); }
  }

  _left() {
    const tm = this._hass.states[this._cfg.timer];
    if (!tm || tm.state === 'idle') return '';
    return clock(tm.state === 'active' ? Math.max(0, Math.ceil((Date.parse(tm.attributes.finishes_at) - Date.now()) / 1000)) : secs(tm.attributes.remaining));
  }
  _tick() { const el = this.shadowRoot && this.shadowRoot.querySelector('.tl'); if (el && this._hass) el.textContent = this._left(); }

  async _click(e) {
    const b = e.target.closest && e.target.closest('[data-a]');
    if (!b || b.disabled) return;
    const h = this._hass, c = this._cfg, t = lang(h);
    this._err = '';
    try {
      if (b.dataset.a === 'tcancel') await h.callService('timer', 'cancel', { entity_id: c.timer });
      else {
        if ((h.states[c.entity] || {}).state === 'off') await h.callService('climate', 'turn_on', { entity_id: c.entity });
        await h.callService('timer', 'start', { entity_id: c.timer, duration: Number(b.dataset.v) * 60 });
      }
    } catch (x) { this._err = x.code === 'unauthorized' ? t.admin : x.message || t.no_start; }
    this._sig = ''; this.hass = h;
  }

  _render() {
    const r = this.shadowRoot, h = this._hass;
    if (!h || !r) return;
    const t = lang(h), c = this._cfg, s = h.states[c.entity], tm = h.states[c.timer];
    let body;
    if (!c.entity || !c.timer) body = '<p class="pnote">' + t.timer_setup + '</p>';
    else if (!s || !tm || s.state === 'unavailable') body = '<p class="perr">' + t.unavailable + '</p>';
    else {
      const run = tm.state !== 'idle', cur = run && secs(tm.attributes.duration);
      body = '<h4>' + esc(c.title || t.timer) + ' <span class="tl">' + this._left() + '</span></h4><div class="fans">'
        + c.durations.map(m => '<button class="fan' + (cur === m * 60 ? ' sel' : '') + '" data-a="tstart" data-v="' + m + '" aria-label="' + t.run_for + ' ' + durT(m) + '" aria-pressed="' + (cur === m * 60) + '">' + durT(m) + '</button>').join('')
        + (run ? '<button class="fan" data-a="tcancel" aria-label="' + t.cancel_timer + '">' + t.cancel + '</button>' : '') + '</div>'
        + (this._err ? '<p class="perr" role="alert">' + esc(this._err) + '</p>' : '');
    }
    r.innerHTML = CSS + '<ha-card><div class="root">' + body + '</div></ha-card>';
  }
}

class AcTimerCardEditor extends HTMLElement {
  setConfig(c) { this._cfg = c; this._draw(); }
  set hass(h) { this._hass = h; this._draw(); }
  _draw() {
    if (!this._hass || !this._cfg) return;
    if (!this._f) {
      this._f = document.createElement('ha-form');
      this._f.addEventListener('value-changed', e => this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: e.detail.value }, bubbles: true, composed: true })));
      this.append(this._f);
    }
    Object.assign(this._f, { hass: this._hass, data: this._cfg }, AcTimerCard._form(lang(this._hass)));
  }
}

/* Visual editor: the schema form, plus a button that lets an admin create the schedule helper and fill it in. */
class AcScheduleCardEditor extends HTMLElement {
  setConfig(c) { this._cfg = c; this._draw(); }
  set hass(h) { this._hass = h; this._draw(); }

  _draw() {
    const h = this._hass, c = this._cfg;
    if (!h || !c) return;
    const t = lang(h);
    if (!this._f) {
      this._f = document.createElement('ha-form');
      this._f.addEventListener('value-changed', e => this._set(e.detail.value));
      this._b = document.createElement('ha-button');
      this._b.addEventListener('click', () => this._create());
      this._m = document.createElement('p');
      this._m.setAttribute('role', 'alert');
      this._m.style.cssText = 'margin:8px 0 0;color:var(--error-color)';
      this.append(this._f, this._b, this._m);
    }
    Object.assign(this._f, { hass: h, data: c }, AcScheduleCard._form(t));
    this._b.textContent = t.create;
    this._b.style.display = h.user && h.user.is_admin && c.entity && !c.schedule ? '' : 'none';
    this._b.disabled = !!this._busy;
  }

  _set(c) {
    this._cfg = c; this._draw();
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: c }, bubbles: true, composed: true }));
  }

  async _create() {
    const h = this._hass, t = lang(h), s = h.states[this._cfg.entity];
    if (this._busy) return;
    this._busy = true; this._m.textContent = ''; this._draw();
    try {
      const name = t.new_name.replace('{n}', String((s && s.attributes.friendly_name) || this._cfg.entity).trim());
      const sc = await h.callWS({ type: 'schedule/create', name, icon: 'mdi:calendar-clock' });
      let id;
      for (let i = 0; i < 20 && !id; i++) {
        const e = (await h.callWS({ type: 'config/entity_registry/list' })).find(x => x.platform === 'schedule' && x.unique_id === sc.id);
        if (e) id = e.entity_id; else await new Promise(r => setTimeout(r, 250));
      }
      if (!id) throw new Error(t.no_create);
      this._set(Object.assign({}, this._cfg, { schedule: id }));
    } catch (e) {
      this._m.textContent = e.code === 'unauthorized' ? t.admin : e.message || t.no_create;
    }
    this._busy = false; this._draw();
  }
}

customElements.define('ac-schedule-card', AcScheduleCard);
customElements.define('ac-schedule-card-editor', AcScheduleCardEditor);
customElements.define('ac-timer-card', AcTimerCard);
customElements.define('ac-timer-card-editor', AcTimerCardEditor);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'ac-schedule-card', name: 'AC Schedule Card', description: 'Weekly programs for a climate entity, stored in a schedule helper.',
  preview: true, documentationURL: 'https://github.com/cesarmigueloc/ac-schedule-card' },
  { type: 'ac-timer-card', name: 'AC Timer Card', description: 'Run a climate entity for 15, 30 or 60 minutes, then turn it off.',
  preview: true, documentationURL: 'https://github.com/cesarmigueloc/ac-schedule-card#ac-timer-card' });
console.info('%c AC-SCHEDULE-CARD %c ' + VERSION + ' ', 'background:#38bdf8;color:#000', '');
/* exposed for tests only */
AcScheduleCard._progs = progs; AcScheduleCard._blocks = blocks; AcTimerCard._secs = secs; AcTimerCard._clock = clock;
})();
