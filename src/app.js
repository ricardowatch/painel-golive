// src/app.js
import {
  setCurrentContext,
  getCurrentContext,
  getConfig,
  updateConfig,
  addDeviceRule,
  removeDeviceRule
} from './rollout-state.js';

import { simulateRolloutCheck } from './rollout-service.js';

document.addEventListener('DOMContentLoaded', () => {
  // --------- ELEMENTOS DOM ---------
  const envSelect = document.getElementById('envSelect');
  const brandSelect = document.getElementById('brandSelect');
  const rolloutActiveCheckbox = document.getElementById('rolloutActiveCheckbox');
  const strategySelect = document.getElementById('strategySelect');
  const percentV4Input = document.getElementById('percentV4Input');
  const percentField = document.getElementById('percentField');
  const forceAllV3Btn = document.getElementById('forceAllV3Btn');
  const lastUpdateText = document.getElementById('lastUpdateText');

  const ruleManufacturerInput = document.getElementById(
    'ruleManufacturerInput'
  );
  const ruleVersionSelect = document.getElementById('ruleVersionSelect');
  const rulePercentV4Input = document.getElementById('rulePercentV4Input');
  const addRuleBtn = document.getElementById('addRuleBtn');
  const rulesTableBody = document.getElementById('rulesTableBody');

  const simBrandInput = document.getElementById('simBrand');
  const simEnvInput = document.getElementById('simEnv');
  const simDeviceTypeInput = document.getElementById('simDeviceType');
  const simManufacturerInput = document.getElementById('simManufacturer');
  const simulateBtn = document.getElementById('simulateBtn');
  const simulateResultEl = document.getElementById('simulateResult');

  // --------- HELPERS DE UI ---------

  function formatDateTime(dt) {
    if (!dt) return 'Nunca configurado';
    const d = new Date(dt);
    return d.toLocaleString('pt-BR');
  }

  function getContextFromUI() {
    const env = envSelect.value || 'PROD';
    const brand = brandSelect.value || 'WATCH';
    return { env, brand };
  }

  function refreshConfigUI() {
    const { env, brand } = getContextFromUI();
    setCurrentContext(env, brand);

    const cfg = getConfig(env, brand);

    rolloutActiveCheckbox.checked = cfg.rolloutActive;
    strategySelect.value = cfg.strategy;
    percentV4Input.value = cfg.percentV4;
    percentField.style.display = cfg.strategy === 'gradual' ? 'block' : 'none';
    lastUpdateText.textContent = formatDateTime(cfg.lastUpdate);

    renderRulesTable(cfg.deviceRules);
  }

  function renderRulesTable(rules) {
    rulesTableBody.innerHTML = '';
    rules.forEach((rule, index) => {
      const tr = document.createElement('tr');

      const tdManufacturer = document.createElement('td');
      tdManufacturer.textContent = rule.manufacturer;

      const tdVersion = document.createElement('td');
      tdVersion.textContent = rule.version;

      const tdPercent = document.createElement('td');
      tdPercent.textContent =
        typeof rule.percentV4 === 'number' ? `${rule.percentV4}%` : '-';

      const tdActions = document.createElement('td');
      const removeBtn = document.createElement('button');
      removeBtn.textContent = 'Remover';
      removeBtn.className = 'link-button';
      removeBtn.addEventListener('click', () => {
        const { env, brand } = getContextFromUI();
        removeDeviceRule(env, brand, index);
        refreshConfigUI();
      });
      tdActions.appendChild(removeBtn);

      tr.appendChild(tdManufacturer);
      tr.appendChild(tdVersion);
      tr.appendChild(tdPercent);
      tr.appendChild(tdActions);

      rulesTableBody.appendChild(tr);
    });
  }

  // --------- EVENTOS – CONTEXTO ---------

  envSelect.addEventListener('change', () => {
    refreshConfigUI();
  });

  brandSelect.addEventListener('change', () => {
    refreshConfigUI();
  });

  rolloutActiveCheckbox.addEventListener('change', () => {
    const { env, brand } = getContextFromUI();
    updateConfig(env, brand, { rolloutActive: rolloutActiveCheckbox.checked });
    refreshConfigUI();
  });

  strategySelect.addEventListener('change', () => {
    const { env, brand } = getContextFromUI();
    const strategy = strategySelect.value;
    updateConfig(env, brand, { strategy });
    refreshConfigUI();
  });

  percentV4Input.addEventListener('input', () => {
    const { env, brand } = getContextFromUI();
    const raw = Number(percentV4Input.value || 0);
    const value = Math.min(100, Math.max(0, raw));
    updateConfig(env, brand, { percentV4: value });
    refreshConfigUI();
  });

  forceAllV3Btn.addEventListener('click', () => {
    const { env, brand } = getContextFromUI();
    updateConfig(env, brand, {
      rolloutActive: true,
      strategy: 'allV3',
      percentV4: 0
    });
    refreshConfigUI();
  });

  // --------- EVENTOS – REGRAS DE DEVICE ---------

  addRuleBtn.addEventListener('click', () => {
    const manufacturer = (ruleManufacturerInput.value || '').trim();
    if (!manufacturer) {
      alert('Informe um manufacturer para adicionar a regra.');
      return;
    }

    const version = Number(ruleVersionSelect.value) || 3;
    const percentV4 =
      rulePercentV4Input.value === ''
        ? undefined
        : Math.min(100, Math.max(0, Number(rulePercentV4Input.value || 0)));

    const { env, brand } = getContextFromUI();
    addDeviceRule(env, brand, {
      manufacturer,
      version,
      percentV4
    });

    // limpa inputs
    ruleManufacturerInput.value = '';
    rulePercentV4Input.value = '100';

    refreshConfigUI();
  });

  // --------- EVENTOS – SIMULADOR ---------

  simulateBtn.addEventListener('click', () => {
    const context = getCurrentContext();
    const brand =
      (simBrandInput.value || '').trim() || context.brand || 'WATCH';
    const env = (simEnvInput.value || '').trim() || context.env || 'PROD';
    const deviceType = (simDeviceTypeInput.value || '').trim() || 'tv';
    const manufacturer = (simManufacturerInput.value || '').trim() || 'generic';

    const payload = simulateRolloutCheck({
      env,
      brand,
      deviceType,
      manufacturer
    });

    simulateResultEl.textContent = JSON.stringify(payload, null, 2);
  });

  // --------- BOOT ---------
  refreshConfigUI();
  simulateResultEl.textContent =
    '// Clique em "Simular requisição" para ver a resposta mock da API aqui.';
});
