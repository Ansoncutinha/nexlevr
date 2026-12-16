'use strict';

(function () {
  const els = {
    statusPill: document.getElementById('status-pill'),
    modelBadge: document.getElementById('model-badge'),
    catalogCount: document.getElementById('catalog-count'),
    catalogList: document.getElementById('catalog-list'),
    toolName: document.getElementById('tool-name'),
    toolDesc: document.getElementById('tool-desc'),
    toolSchema: document.getElementById('tool-schema'),
    askForm: document.getElementById('ask-form'),
    promptInput: document.getElementById('prompt-input'),
    askBtn: document.getElementById('ask-btn'),
    askBtnLabel: document.getElementById('ask-btn-label'),
    samplePills: document.getElementById('sample-pills'),
    emptyState: document.getElementById('empty-state'),
    loadingState: document.getElementById('loading-state'),
    answerPanel: document.getElementById('answer-panel'),
    answerModel: document.getElementById('answer-model'),
    answerTools: document.getElementById('answer-tools'),
    answerTime: document.getElementById('answer-time'),
    answerText: document.getElementById('answer-text'),
    tracePanel: document.getElementById('trace-panel'),
    stepsTimeline: document.getElementById('steps-timeline')
  };

  function renderCatalog(products) {
    els.catalogCount.textContent = `${products.length} items`;
    els.catalogList.textContent = '';

    products.forEach((p) => {
      const row = document.createElement('div');
      row.className = 'catalog-item';

      const left = document.createElement('div');
      const name = document.createElement('div');
      name.className = 'catalog-name';
      name.textContent = p.name;

      const meta = document.createElement('div');
      meta.className = 'catalog-meta';
      meta.textContent = `${p.category} · ${p.sku}`;

      left.appendChild(name);
      left.appendChild(meta);

      const right = document.createElement('div');
      right.className = 'catalog-right';

      const price = document.createElement('div');
      price.className = 'catalog-price';
      price.textContent = `$${p.priceUsd}`;

      const stock = document.createElement('span');
      stock.className = `stock-pill${p.inStock ? '' : ' out'}`;
      stock.textContent = p.inStock ? 'In stock' : 'Out of stock';

      right.appendChild(price);
      right.appendChild(stock);

      row.appendChild(left);
      row.appendChild(right);
      els.catalogList.appendChild(row);
    });
  }

  function renderResult(data) {
    els.loadingState.hidden = true;
    els.emptyState.hidden = true;
    els.answerPanel.hidden = false;
    els.tracePanel.hidden = false;

    els.answerModel.textContent = data.model || 'gemini';
    els.answerTools.textContent = `${data.toolCallsCount} tool call${data.toolCallsCount === 1 ? '' : 's'}`;
    els.answerTime.textContent = `${data.durationMs}ms`;
    els.answerText.textContent = data.answer;

    els.stepsTimeline.textContent = '';
    (data.steps || []).forEach((s) => {
      const card = document.createElement('div');
      card.className = 'trace-step';

      const head = document.createElement('div');
      head.className = 'trace-step-head';

      const num = document.createElement('span');
      num.className = 'trace-num';
      num.textContent = `STEP ${String(s.step).padStart(2, '0')}`;

      const phase = document.createElement('span');
      phase.className = 'trace-phase';
      phase.textContent = s.phase;

      head.appendChild(num);
      head.appendChild(phase);

      const title = document.createElement('p');
      title.className = 'trace-title';
      title.textContent = s.title;

      const pre = document.createElement('pre');
      pre.className = 'code-block';
      pre.textContent = JSON.stringify(s.detail, null, 2);

      card.appendChild(head);
      card.appendChild(title);
      card.appendChild(pre);
      els.stepsTimeline.appendChild(card);
    });
  }

  async function askAssistant(promptText) {
    const prompt = (promptText || els.promptInput.value).trim();
    if (!prompt) return;
    els.promptInput.value = prompt;

    els.askBtn.disabled = true;
    els.askBtnLabel.textContent = 'Running...';
    els.emptyState.hidden = true;
    els.answerPanel.hidden = true;
    els.tracePanel.hidden = true;
    els.loadingState.hidden = false;

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Request failed');
      renderResult(data);
    } catch (err) {
      els.loadingState.hidden = true;
      els.emptyState.hidden = false;
      alert(err.message || 'Could not complete tool-use loop');
    } finally {
      els.askBtn.disabled = false;
      els.askBtnLabel.textContent = 'Run Tool-Use Loop';
    }
  }

  async function init() {
    const res = await fetch('/api/products');
    const data = await res.json();

    renderCatalog(data.products || []);
    if (data.tool) {
      els.toolName.textContent = data.tool.name;
      els.toolDesc.textContent = data.tool.description;
      els.toolSchema.textContent = JSON.stringify(data.tool.parameters, null, 2);
    }

    els.modelBadge.textContent = data.geminiConfigured
      ? 'Gemini AI Connected'
      : 'Offline Fallback Mode';

    els.askForm.addEventListener('submit', (e) => {
      e.preventDefault();
      askAssistant();
    });

    els.samplePills.querySelectorAll('.sample-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        askAssistant(btn.dataset.prompt);
      });
    });
  }

  init().catch((err) => console.error('Failed to initialize:', err));
})();
