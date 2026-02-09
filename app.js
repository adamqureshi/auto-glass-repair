/*
  Impex Auto Glass — Estimate Tool (Demo)
  Mobile-first, no build step.
  - Multi-step intake with progress
  - Save & restore (localStorage + optional share link)
  - Tiny "Auto Glass AI" helper bubble (rule-based)

  NOTE: All pricing is placeholder/demo logic.
*/

(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const STORAGE_KEY = 'impex_auto_glass_demo_state_v1';

  const state = {
    step: 0,
    zip: '',
    year: '',
    make: '',
    model: '',
    glassType: '',
    adas: 'not_sure',
    damageType: '',
    damageSize: 'medium',
    photoName: '',
    serviceType: '',
    address: '',
    drivable: 'yes',
    journey: 'just_checking',
    payment: '',
    insuranceCompany: '',
    claimStatus: 'not_sure',
    fullName: '',
    phone: '',
    email: '',
    notes: ''
  };

  // ----- Encoding helpers (share links) -----
  const encodeState = (obj) => {
    const json = JSON.stringify(obj);
    // Safe btoa for unicode
    return btoa(unescape(encodeURIComponent(json)));
  };

  const decodeState = (str) => {
    const json = decodeURIComponent(escape(atob(str)));
    return JSON.parse(json);
  };

  // ----- UI helpers -----
  const toastEl = $('#toast');
  let toastTimer = null;
  function toast(msg, opts = {}) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, opts.duration ?? 2400);
  }

  function clampZip(v) {
    return String(v || '').replace(/[^0-9]/g, '').slice(0, 5);
  }

  function formatMoneyRange(low, high) {
    const f = (n) => new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
    return `${f(low)} – ${f(high)}`;
  }

  // ----- Step rendering -----
  const steps = [
    {
      id: 'location',
      title: 'Your location',
      render: () => `
        <div class="kpi">
          <strong>Quick estimate, made for mobile.</strong><br/>
          <span class="muted">We use your ZIP to confirm service area and give a more realistic range.</span>
        </div>

        <div class="field">
          <label class="label" for="zip">ZIP code</label>
          <input class="input" id="zip" name="zip" inputmode="numeric" autocomplete="postal-code" placeholder="e.g., 10001" value="${escapeHtml(state.zip)}" />
          <div class="help">5 digits is perfect.</div>
        </div>

        <div class="field">
          <div class="label">Where are you in the process?</div>
          <div class="grid">
            ${cardPick('journey', 'just_checking', 'Just checking price', 'Fast estimate range', '🧾')}
            ${cardPick('journey', 'soon', 'Need it this week', 'Plan the quickest option', '📅')}
            ${cardPick('journey', 'urgent', 'ASAP / emergency', 'We’ll prioritize next steps', '🚨')}
          </div>
        </div>

        <div class="help">You can always change this later — we’re here to help either way.</div>
      `,
      validate: () => state.zip.length === 5,
    },
    {
      id: 'vehicle',
      title: 'Vehicle & glass',
      render: () => {
        const years = buildYearOptions();
        const showAdas = state.glassType === 'windshield';
        return `
          <div class="field">
            <div class="label">What glass do you need help with?</div>
            <div class="grid">
              ${cardPick('glassType', 'windshield', 'Windshield', 'Repair or replacement', '🪟')}
              ${cardPick('glassType', 'door', 'Door glass', 'Side window replacement', '🚪')}
              ${cardPick('glassType', 'back', 'Back glass', 'Rear windshield replacement', '🚙')}
              ${cardPick('glassType', 'quarter', 'Quarter glass', 'Small side/rear panel', '🧩')}
              ${cardPick('glassType', 'sunroof', 'Sunroof / roof glass', 'Panoramic or roof panel', '🌤️')}
            </div>
          </div>

          <div class="field">
            <div class="label">Vehicle basics (optional, but helpful)</div>
            <div class="grid grid--2">
              <div>
                <label class="label" for="year">Year</label>
                <select class="input" id="year" name="year">
                  <option value="">Select</option>
                  ${years}
                </select>
              </div>
              <div>
                <label class="label" for="make">Make</label>
                <input class="input" id="make" name="make" autocomplete="off" placeholder="Toyota" value="${escapeHtml(state.make)}" />
              </div>
            </div>
          </div>

          <div class="field">
            <label class="label" for="model">Model</label>
            <input class="input" id="model" name="model" autocomplete="off" placeholder="Camry" value="${escapeHtml(state.model)}" />
            <div class="help">If you’re not sure, no worries — we can confirm it later.</div>
          </div>

          ${showAdas ? `
            <div class="field">
              <div class="label">Does your vehicle have a front camera/sensors (lane assist, adaptive cruise)?</div>
              <div class="grid">
                ${cardPick('adas', 'yes', 'Yes', 'Likely needs calibration after replacement', '🎯')}
                ${cardPick('adas', 'no', 'No', 'Probably no calibration needed', '✅')}
                ${cardPick('adas', 'not_sure', 'Not sure', 'We’ll help you confirm', '🤝')}
              </div>
              <div class="help">We’ll guide you — ADAS calibration helps keep safety features working correctly.</div>
            </div>
          ` : ''}
        `;
      },
      validate: () => Boolean(state.glassType),
    },
    {
      id: 'damage',
      title: 'Damage details',
      render: () => {
        const isWindshield = state.glassType === 'windshield';
        const damageChoices = isWindshield
          ? [
              ['chip', 'Chip / small ding', 'Often repairable (when safe)', '🩹'],
              ['crack', 'Crack', 'May require replacement', '⚡'],
              ['shattered', 'Shattered / caved in', 'Replacement required', '💥'],
            ]
          : [
              ['shattered', 'Shattered / missing', 'Replacement required', '💥'],
              ['stuck', 'Stuck / won’t move', 'We’ll diagnose hardware & glass', '🧰'],
              ['crack', 'Cracked', 'Often replacement for side/rear glass', '⚡'],
            ];

        return `
          <div class="kpi">
            <strong>Nice — you’re almost there.</strong><br/>
            <span class="muted">A few details helps us estimate repair vs replacement.</span>
          </div>

          <div class="field">
            <div class="label">What does the damage look like?</div>
            <div class="grid">
              ${damageChoices.map(([val, t, s, icon]) => cardPick('damageType', val, t, s, icon)).join('')}
            </div>
          </div>

          <div class="field">
            <div class="label">Size (best guess)</div>
            <div class="grid">
              ${cardPick('damageSize', 'small', 'Small', 'About a coin', '🪙')}
              ${cardPick('damageSize', 'medium', 'Medium', 'About a credit card', '💳')}
              ${cardPick('damageSize', 'large', 'Large', 'Spreading / long crack', '📏')}
            </div>
          </div>

          <div class="field">
            <label class="label" for="photo">Photo (optional)</label>
            <input class="input" id="photo" name="photo" type="file" accept="image/*" />
            <div class="help">Optional — a photo can speed up confirmation. This demo stores the file name only.</div>
            ${state.photoName ? `<div class="help"><span class="badge">Selected:</span> ${escapeHtml(state.photoName)}</div>` : ''}
          </div>
        `;
      },
      validate: () => Boolean(state.damageType),
    },
    {
      id: 'service',
      title: 'Service options',
      render: () => `
        <div class="field">
          <div class="label">How do you want to get this done?</div>
          <div class="grid">
            ${cardPick('serviceType', 'mobile', 'Mobile service', 'We come to you (where available)', '🚐')}
            ${cardPick('serviceType', 'shop', 'In-shop drop-off', 'Bring it to our shop', '🏪')}
          </div>
          <div class="help">We’ll confirm what’s best based on your vehicle, glass type, and location.</div>
        </div>

        <div class="field">
          <div class="label">Is the vehicle drivable?</div>
          <div class="grid">
            ${cardPick('drivable', 'yes', 'Yes', 'You can drive it safely', '✅')}
            ${cardPick('drivable', 'no', 'No', 'We should plan carefully', '⚠️')}
          </div>
        </div>

        <div class="field">
          <label class="label" for="address">Service address (optional)</label>
          <input class="input" id="address" name="address" autocomplete="street-address" placeholder="Street / city (optional for estimate)" value="${escapeHtml(state.address)}" />
          <div class="help">For mobile service, an address helps us confirm parking/safety. You can keep it general for now.</div>
        </div>

        <div class="kpi">
          <strong>Drop-off vs mobile: what to expect</strong><br/>
          <span class="muted">
            Mobile is convenient when conditions allow. In-shop is often best for complex installs and calibrations.
            We’ll recommend the smoothest option.
          </span>
        </div>
      `,
      validate: () => Boolean(state.serviceType),
    },
    {
      id: 'payment',
      title: 'Payment & contact',
      render: () => {
        const showInsurance = state.payment === 'insurance';
        return `
          <div class="field">
            <div class="label">How would you like to pay?</div>
            <div class="grid">
              ${cardPick('payment', 'insurance', 'Use insurance', 'We can help confirm coverage', '🛡️')}
              ${cardPick('payment', 'card', 'Pay by card', 'We’ll send a secure link after confirmation', '💳')}
              ${cardPick('payment', 'not_sure', 'Not sure yet', 'Totally fine — we’ll guide you', '🤝')}
            </div>
          </div>

          ${showInsurance ? `
            <div class="field">
              <label class="label" for="insuranceCompany">Insurance company (optional)</label>
              <input class="input" id="insuranceCompany" name="insuranceCompany" autocomplete="off" placeholder="e.g., GEICO" value="${escapeHtml(state.insuranceCompany)}" />
              <div class="help">If you don’t know it yet, you can skip.</div>
            </div>

            <div class="field">
              <div class="label">Do you already have a claim number?</div>
              <div class="grid">
                ${cardPick('claimStatus', 'yes', 'Yes', 'We’ll use it to verify details', '✅')}
                ${cardPick('claimStatus', 'no', 'No', 'We can help you start one', '🧾')}
                ${cardPick('claimStatus', 'not_sure', 'Not sure', 'No problem', '🤝')}
              </div>
            </div>
          ` : ''}

          <div class="kpi">
            <strong>Where you are in the journey</strong><br/>
            <span class="muted">Intake → Confirm details → Schedule → Service &amp; (if needed) ADAS calibration.</span>
          </div>

          <div class="field">
            <label class="label" for="fullName">Your name</label>
            <input class="input" id="fullName" name="fullName" autocomplete="name" placeholder="First & last" value="${escapeHtml(state.fullName)}" />
          </div>

          <div class="grid grid--2">
            <div class="field">
              <label class="label" for="phone">Phone (recommended)</label>
              <input class="input" id="phone" name="phone" inputmode="tel" autocomplete="tel" placeholder="(555) 555-5555" value="${escapeHtml(state.phone)}" />
            </div>
            <div class="field">
              <label class="label" for="email">Email (optional)</label>
              <input class="input" id="email" name="email" inputmode="email" autocomplete="email" placeholder="you@example.com" value="${escapeHtml(state.email)}" />
            </div>
          </div>

          <div class="field">
            <label class="label" for="notes">Anything else we should know? (optional)</label>
            <textarea class="input" id="notes" name="notes" rows="3" placeholder="Example: parked in a garage, rain expected, camera behind rearview mirror…">${escapeHtml(state.notes)}</textarea>
          </div>

          <div class="help">By submitting, you’re asking us to contact you about your estimate. (Demo — no data is sent.)</div>
        `;
      },
      validate: () => {
        const hasContact = (state.phone && state.phone.trim().length >= 7) || (state.email && state.email.includes('@'));
        return Boolean(state.payment) && Boolean(state.fullName.trim()) && hasContact;
      },
    },
    {
      id: 'estimate',
      title: 'Your estimate',
      render: () => {
        const quote = buildEstimate();
        const summary = buildSummary();

        return `
          <div class="kpi">
            <strong>Your demo estimate range</strong><br/>
            <div style="font-size:22px; margin-top:6px; font-weight:950; letter-spacing:-0.4px;">${escapeHtml(quote.range)}</div>
            <div class="muted" style="margin-top:6px;">
              ${escapeHtml(quote.note)}
            </div>
          </div>

          <div class="field">
            <div class="label">What we used to estimate</div>
            <div class="kpi">${summary}</div>
            <div class="help">Want to tweak something? Tap <strong>Back</strong> to edit — quick and easy.</div>
          </div>

          <div class="field">
            <div class="label">Next best step</div>
            <div class="kpi">
              <strong>${escapeHtml(quote.nextTitle)}</strong><br/>
              <span class="muted">${escapeHtml(quote.nextBody)}</span>
            </div>
          </div>

          <div class="field">
            <div class="label">Save &amp; share (optional)</div>
            <button class="btn btn--ghost" type="button" id="copyLinkBtn">Copy share link</button>
            <div class="help">Helpful if you want to finish later on another device. The link contains your answers.</div>
          </div>

          <div class="field">
            <button class="btn btn--primary" type="button" id="requestBtn">Request scheduling (demo)</button>
            <div class="help">This is a demo button — in a real build, it could text/email your team or create an appointment.</div>
          </div>

          <p class="disclaimer">
            Demo disclaimer: Real pricing can change based on glass availability, sensors/ADAS, rust/trim conditions,
            and final inspection. We’ll confirm everything with you before any work begins.
          </p>
        `;
      },
      validate: () => true,
    },
  ];

  function escapeHtml(str) {
    return String(str ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function buildYearOptions() {
    const now = new Date().getFullYear();
    const start = now;
    const end = now - 35;
    let out = '';
    for (let y = start; y >= end; y--) {
      const selected = String(state.year) === String(y) ? 'selected' : '';
      out += `<option value="${y}" ${selected}>${y}</option>`;
    }
    return out;
  }

  function cardPick(key, value, title, sub, icon) {
    const pressed = String(state[key]) === String(value);
    return `
      <button
        class="cardpick"
        type="button"
        data-pick="${key}"
        data-value="${value}"
        aria-pressed="${pressed}"
      >
        <div>
          <div class="cardpick__title">${escapeHtml(title)}</div>
          <div class="cardpick__sub">${escapeHtml(sub)}</div>
        </div>
        <div class="cardpick__icon" aria-hidden="true">${escapeHtml(icon)}</div>
      </button>
    `;
  }

  function setStep(idx) {
    state.step = Math.max(0, Math.min(idx, steps.length - 1));
    render();
  }

  function render() {
    // Header
    const stepText = $('#stepText');
    const stepTitle = $('#stepTitle');
    const progressFill = $('#progressFill');

    const current = steps[state.step];
    if (stepText) stepText.textContent = `Step ${state.step + 1} of ${steps.length}`;
    if (stepTitle) stepTitle.textContent = current.title;

    if (progressFill) {
      const denom = Math.max(1, steps.length - 1);
      const pct = (state.step / denom) * 100;
      progressFill.style.width = `${pct}%`;
    }

    // Content
    const stepContent = $('#stepContent');
    stepContent.innerHTML = current.render();

    // Bind inputs
    bindStepInputs();

    // Nav
    const backBtn = $('#backBtn');
    const nextBtn = $('#nextBtn');

    backBtn.disabled = state.step === 0;

    if (state.step === steps.length - 2) {
      nextBtn.textContent = 'Get estimate';
    } else if (state.step === steps.length - 1) {
      nextBtn.textContent = 'Start over';
    } else {
      nextBtn.textContent = 'Next';
    }

    nextBtn.disabled = !current.validate();

    // Step-specific buttons
    const copyLinkBtn = $('#copyLinkBtn');
    if (copyLinkBtn) {
      copyLinkBtn.addEventListener('click', copyShareLink);
    }

    const requestBtn = $('#requestBtn');
    if (requestBtn) {
      requestBtn.addEventListener('click', () => {
        toast('Demo: scheduling request captured ✅');
      });
    }
  }

  function bindStepInputs() {
    // Card picks
    $$('.cardpick').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-pick');
        const value = btn.getAttribute('data-value');
        if (!key) return;
        state[key] = value;

        // Friendly defaults
        if (key === 'glassType') {
          state.damageType = '';
          state.photoName = '';
          if (value !== 'windshield') {
            state.adas = 'not_sure';
          }
        }

        render();
      });
    });

    // Text/inputs
    const zip = $('#zip');
    if (zip) {
      zip.addEventListener('input', (e) => {
        state.zip = clampZip(e.target.value);
        e.target.value = state.zip;
        syncNextEnabled();
      });
    }

    const year = $('#year');
    if (year) {
      year.value = state.year;
      year.addEventListener('change', (e) => {
        state.year = e.target.value;
      });
    }

    const make = $('#make');
    if (make) {
      make.addEventListener('input', (e) => {
        state.make = e.target.value;
      });
    }

    const model = $('#model');
    if (model) {
      model.addEventListener('input', (e) => {
        state.model = e.target.value;
      });
    }

    const address = $('#address');
    if (address) {
      address.addEventListener('input', (e) => {
        state.address = e.target.value;
      });
    }

    const insuranceCompany = $('#insuranceCompany');
    if (insuranceCompany) {
      insuranceCompany.addEventListener('input', (e) => {
        state.insuranceCompany = e.target.value;
      });
    }

    const fullName = $('#fullName');
    if (fullName) {
      fullName.addEventListener('input', (e) => {
        state.fullName = e.target.value;
        syncNextEnabled();
      });
    }

    const phone = $('#phone');
    if (phone) {
      phone.addEventListener('input', (e) => {
        state.phone = e.target.value;
        syncNextEnabled();
      });
    }

    const email = $('#email');
    if (email) {
      email.addEventListener('input', (e) => {
        state.email = e.target.value;
        syncNextEnabled();
      });
    }

    const notes = $('#notes');
    if (notes) {
      notes.addEventListener('input', (e) => {
        state.notes = e.target.value;
      });
    }

    const photo = $('#photo');
    if (photo) {
      photo.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        state.photoName = file ? file.name : '';
        render();
      });
    }
  }

  function syncNextEnabled() {
    const nextBtn = $('#nextBtn');
    if (!nextBtn) return;
    nextBtn.disabled = !steps[state.step].validate();
  }

  // ----- Save/restore -----
  function saveToLocal({ quiet = false } = {}) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (!quiet) toast('Saved ✅');
      updateRestoreButton();
    } catch (e) {
      toast('Could not save on this device.');
    }
  }

  function restoreFromLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        toast('No saved progress found yet.');
        return false;
      }
      const obj = JSON.parse(raw);
      hydrate(obj);
      toast('Restored ✅');
      return true;
    } catch (e) {
      toast('Could not restore saved progress.');
      return false;
    }
  }

  function updateRestoreButton() {
    const btn = $('#restoreBtn');
    if (!btn) return;
    const has = !!localStorage.getItem(STORAGE_KEY);
    btn.disabled = !has;
  }

  function hydrate(obj) {
    const safe = { ...state, ...obj };
    Object.keys(state).forEach((k) => {
      state[k] = safe[k];
    });
    state.step = Math.max(0, Math.min(Number(safe.step ?? 0), steps.length - 1));
    render();
  }

  function copyShareLink() {
    try {
      const payload = encodeState({ ...state });
      const url = `${location.origin}${location.pathname}#s=${payload}`;
      navigator.clipboard?.writeText(url);
      toast('Share link copied ✅');
    } catch (e) {
      toast('Could not copy link on this browser.');
    }
  }

  function maybeLoadFromHash() {
    const hash = location.hash || '';
    if (!hash.startsWith('#s=')) return false;
    const payload = hash.slice(3);
    if (!payload) return false;

    try {
      const obj = decodeState(payload);
      hydrate(obj);
      toast('Loaded from link ✅');
      return true;
    } catch (e) {
      toast('That share link looks invalid.');
      return false;
    }
  }

  function resetAll() {
    const fresh = {
      step: 0,
      zip: '',
      year: '',
      make: '',
      model: '',
      glassType: '',
      adas: 'not_sure',
      damageType: '',
      damageSize: 'medium',
      photoName: '',
      serviceType: '',
      address: '',
      drivable: 'yes',
      journey: 'just_checking',
      payment: '',
      insuranceCompany: '',
      claimStatus: 'not_sure',
      fullName: '',
      phone: '',
      email: '',
      notes: ''
    };
    hydrate(fresh);
    saveToLocal({ quiet: true });
    toast('Started fresh ✅');
  }

  // ----- Estimate logic (demo placeholder) -----
  function buildEstimate() {
    // Base ranges by glass type
    const base = {
      windshield: [350, 600],
      door: [250, 450],
      back: [300, 550],
      quarter: [220, 400],
      sunroof: [500, 900],
    };

    let low = 250;
    let high = 450;

    if (state.glassType && base[state.glassType]) {
      [low, high] = base[state.glassType];
    }

    // Repair-style pricing (windshield chip)
    if (state.glassType === 'windshield' && state.damageType === 'chip') {
      low = 80;
      high = 160;
    }

    // Damage size adjustments
    const sizeAdj = {
      small: [0, 0],
      medium: [25, 50],
      large: [75, 150],
    };
    const adj = sizeAdj[state.damageSize] || [0, 0];
    low += adj[0];
    high += adj[1];

    // Mobile service adjustment
    if (state.serviceType === 'mobile') {
      low += 50;
      high += 120;
    }

    // ADAS adjustment (windshield replacement)
    const replacingWindshield = state.glassType === 'windshield' && state.damageType !== 'chip';
    if (replacingWindshield) {
      if (state.adas === 'yes') {
        low += 180;
        high += 420;
      } else if (state.adas === 'not_sure') {
        low += 90;
        high += 260;
      }
    }

    // Drivable "no" may require extra handling
    if (state.drivable === 'no') {
      low += 40;
      high += 140;
    }

    // Insurance note
    let note = 'Placeholder range for demo purposes. We’ll confirm the final price after we verify your vehicle and glass.';
    if (state.payment === 'insurance') {
      note = 'Insurance pricing depends on coverage & deductible. We’ll confirm your options and the out‑of‑pocket amount.';
    }

    // Next best step
    const urgent = state.journey === 'urgent';
    const nextTitle = urgent ? 'Let’s get you taken care of fast.' : 'Next: quick confirmation & scheduling.';
    const nextBody = urgent
      ? 'We’ll confirm availability and the safest option (mobile vs drop-off), then schedule the earliest slot.'
      : 'We’ll follow up to confirm glass availability, ADAS needs, and the best service option for you.';

    return {
      low,
      high,
      range: formatMoneyRange(low, high),
      note,
      nextTitle,
      nextBody,
    };
  }

  function niceLabel(key, value) {
    const maps = {
      glassType: {
        windshield: 'Windshield',
        door: 'Door glass',
        back: 'Back glass',
        quarter: 'Quarter glass',
        sunroof: 'Sunroof / roof glass',
      },
      damageType: {
        chip: 'Chip',
        crack: 'Crack',
        shattered: 'Shattered',
        stuck: 'Stuck / won’t move',
      },
      damageSize: {
        small: 'Small',
        medium: 'Medium',
        large: 'Large',
      },
      serviceType: {
        mobile: 'Mobile service',
        shop: 'In-shop drop-off',
      },
      drivable: {
        yes: 'Yes',
        no: 'No',
      },
      journey: {
        just_checking: 'Just checking price',
        soon: 'Need it this week',
        urgent: 'ASAP / emergency',
      },
      payment: {
        insurance: 'Insurance',
        card: 'Card',
        not_sure: 'Not sure yet',
      },
      adas: {
        yes: 'Yes',
        no: 'No',
        not_sure: 'Not sure',
      },
    };

    return (maps[key] && maps[key][value]) ? maps[key][value] : String(value || '—');
  }

  function buildSummary() {
    const parts = [];

    parts.push(`<div class="inline"><span class="badge">ZIP</span> ${escapeHtml(state.zip || '—')}</div>`);
    parts.push(`<div class="inline"><span class="badge">Journey</span> ${escapeHtml(niceLabel('journey', state.journey))}</div>`);
    parts.push(`<div class="inline"><span class="badge">Glass</span> ${escapeHtml(niceLabel('glassType', state.glassType))}</div>`);
    parts.push(`<div class="inline"><span class="badge">Damage</span> ${escapeHtml(niceLabel('damageType', state.damageType))} (${escapeHtml(niceLabel('damageSize', state.damageSize))})</div>`);
    parts.push(`<div class="inline"><span class="badge">Service</span> ${escapeHtml(niceLabel('serviceType', state.serviceType))} • Drivable: ${escapeHtml(niceLabel('drivable', state.drivable))}</div>`);

    if (state.glassType === 'windshield') {
      parts.push(`<div class="inline"><span class="badge">ADAS</span> ${escapeHtml(niceLabel('adas', state.adas))}</div>`);
    }

    parts.push(`<div class="inline"><span class="badge">Payment</span> ${escapeHtml(niceLabel('payment', state.payment))}</div>`);

    const vehicleBits = [state.year, state.make, state.model].filter(Boolean).join(' ');
    if (vehicleBits) {
      parts.push(`<div class="inline"><span class="badge">Vehicle</span> ${escapeHtml(vehicleBits)}</div>`);
    }

    if (state.photoName) {
      parts.push(`<div class="inline"><span class="badge">Photo</span> ${escapeHtml(state.photoName)}</div>`);
    }

    if (state.serviceType === 'mobile' && state.address) {
      parts.push(`<div class="inline"><span class="badge">Address</span> ${escapeHtml(state.address)}</div>`);
    }

    return parts.join('<div style="height:10px"></div>');
  }

  // ----- Global listeners -----
  function bindGlobal() {
    $('#backBtn')?.addEventListener('click', () => {
      if (state.step > 0) setStep(state.step - 1);
    });

    $('#nextBtn')?.addEventListener('click', () => {
      if (state.step === steps.length - 1) {
        resetAll();
        // jump to wizard
        document.getElementById('wizard')?.scrollIntoView({ behavior: 'smooth' });
        return;
      }

      if (!steps[state.step].validate()) {
        toast('Quick check: please complete this step.');
        return;
      }

      // Auto-save as user advances
      saveToLocal({ quiet: true });

      setStep(state.step + 1);

      // keep the wizard header visible
      document.getElementById('wizard')?.scrollIntoView({ behavior: 'smooth' });
    });

    $('#saveTop')?.addEventListener('click', () => {
      saveToLocal();
    });

    $('#saveInline')?.addEventListener('click', () => {
      saveToLocal();
    });

    $('#restoreBtn')?.addEventListener('click', () => {
      restoreFromLocal();
      document.getElementById('wizard')?.scrollIntoView({ behavior: 'smooth' });
    });

    // When the hash changes (user pastes share link)
    window.addEventListener('hashchange', () => {
      maybeLoadFromHash();
    });

    // Chat
    bindChat();
  }

  // ----- Chat bubble (tiny rule-based helper) -----
  function bindChat() {
    const fab = $('#chatFab');
    const panel = $('#chatPanel');
    const close = $('#chatClose');
    const form = $('#chatForm');
    const input = $('#chatInput');
    const body = $('#chatBody');

    function openChat() {
      panel.hidden = false;
      fab.setAttribute('aria-expanded', 'true');
      // greet once
      if (!body.dataset.greeted) {
        addAi('Hi! 👋 I’m Auto Glass AI. Ask me anything while you get your estimate.');
        body.dataset.greeted = '1';
      }
      setTimeout(() => input?.focus(), 20);
    }

    function closeChat() {
      panel.hidden = true;
      fab.setAttribute('aria-expanded', 'false');
      fab?.focus();
    }

    fab?.addEventListener('click', () => {
      if (panel.hidden) openChat();
      else closeChat();
    });

    close?.addEventListener('click', closeChat);

    // Quick chips
    $$('.chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        openChat();
        const q = chip.getAttribute('data-q') || chip.textContent || '';
        handleChat(q);
      });
    });

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const msg = input.value.trim();
      if (!msg) return;
      handleChat(msg);
      input.value = '';
    });

    function addMe(text) {
      const div = document.createElement('div');
      div.className = 'bubble bubble--me';
      div.textContent = text;
      body.appendChild(div);
      body.scrollTop = body.scrollHeight;
    }

    function addAi(text) {
      const div = document.createElement('div');
      div.className = 'bubble bubble--ai';
      div.textContent = text;
      body.appendChild(div);
      body.scrollTop = body.scrollHeight;
    }

    function handleChat(text) {
      addMe(text);

      const t = text.toLowerCase();

      // Tailor a tiny bit to current selections
      const hasAdas = state.glassType === 'windshield';
      const isMobile = state.serviceType === 'mobile';

      let answer = "";

      if (t.includes('repair') && t.includes('replace')) {
        answer = 'In general: chips can often be repaired if they’re small and not in the driver’s line of sight. Cracks usually mean replacement. If you’re unsure, choose the option that’s closest — we’ll confirm.';
      } else if (t.includes('mobile') || t.includes('come to me') || t.includes('house')) {
        answer = 'Yes — mobile service is often available. We’ll confirm the safest setup (flat surface, enough space, and weather). If mobile isn’t ideal for your case, we’ll recommend drop-off.';
      } else if (t.includes('adas') || t.includes('calibration') || t.includes('camera')) {
        answer = hasAdas
          ? 'If your windshield has a forward-facing camera/sensors, calibration may be needed after replacement. That helps lane assist/adaptive cruise work correctly. We’ll guide you based on your exact vehicle.'
          : 'ADAS calibration is mainly a windshield topic (forward-facing camera/sensors). If you’re doing side/rear glass, it’s usually not needed.';
      } else if (t.includes('insurance') || t.includes('deductible') || t.includes('claim')) {
        answer = 'Insurance rules vary. Some policies cover windshield repair with low/zero out-of-pocket, while replacements may involve a deductible. If you choose insurance in the form, we’ll collect the basics and confirm coverage.';
      } else if (t.includes('time') || t.includes('how long') || t.includes('duration')) {
        answer = 'Many repairs are quick. Replacements can take longer, and ADAS calibration can add time. Once we confirm your vehicle and glass, we’ll give a clear time estimate.';
      } else if (t.includes('price') || t.includes('cost') || t.includes('quote')) {
        answer = 'You’re in the right spot — the estimate tool gives a quick range. Final pricing is confirmed after verifying glass availability and any sensor/ADAS needs.';
      } else {
        answer = 'Got it ✅ If you tell me: (1) which glass, (2) chip/crack/shattered, and (3) mobile vs drop-off — I can explain the typical next step.';
      }

      if (isMobile && (t.includes('weather') || t.includes('rain'))) {
        answer += ' For mobile installs, weather can matter — we’ll plan the safest option.';
      }

      addAi(answer);
    }
  }

  // ----- Boot -----
  function boot() {
    updateRestoreButton();
    bindGlobal();

    // Try hash first (share link), then local
    const loadedFromHash = maybeLoadFromHash();
    if (!loadedFromHash) {
      // light attempt to restore if local exists
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const obj = JSON.parse(raw);
          hydrate(obj);
        } else {
          render();
        }
      } catch {
        render();
      }
    }

    // Start button scroll
    $('#startBtn')?.addEventListener('click', () => {
      // small delay so hash scroll works and render is ready
      setTimeout(() => {
        document.getElementById('wizard')?.scrollIntoView({ behavior: 'smooth' });
      }, 10);
    });
  }

  // Ensure DOM is ready (script is defer, but still safe)
  boot();
})();
