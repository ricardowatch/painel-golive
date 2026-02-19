// Estado em memória (MVP) ------------------------------------

const state = {
  currentEnv: 'DEV',
  currentBrand: 'WATCH',
  configs: {}, // chave: `${env}::${brand}` -> objeto de config
};

// Helpers ----------------------------------------------------

function getConfigKey(env, brand) {
  return `${env}::${brand}`;
}

function getCurrentConfig() {
  const key = getConfigKey(state.currentEnv, state.currentBrand);
  if (!state.configs[key]) {
    // Config padrão: rollout inativo, 100% V3
    state.configs[key] = {
      rolloutActive: false,
      strategy: 'allV3', // 'allV3' | 'allV4' | 'gradual'
      percentV4: 0,
      deviceRules: [],
      lastUpdate: null,
    };
  }
  return state.configs[key];
}

function formatDate(date) {
  if (!date) return '-';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

// DOM refs ---------------------------------------------------

const envSelect = document.getElementById('envSelect');
const brandSelect = document.getElementById('brandSelect');
const loadConfigBtn = document.getElementById('loadConfigBtn');

const currentEnvBadge = document.getElementById('currentEnvBadge');
const rolloutActiveCheckbox = document.getElementById('rolloutActiveCheckbox');
const strategyRadios = document.querySelectorAll('input[name="strategy"]');
const gradualConfigDiv = document.getElementById('gradualConfig');
const percentV4Input = document.getElementById('percentV4');

const saveConfigBtn = document.getElementById('saveConfigBtn');
const rollbackBtn = document.getElementById('rollbackBtn');

const rolloutStatusLabel = document.getElementById('rolloutStatusLabel');
const strategyLabel = document.getElementById('strategyLabel');
const lastUpdateLabel = document.getElementById('lastUpdateLabel');

const deviceRulesTableBody = document.querySelector(
  '#deviceRulesTable tbody',
);
const addDeviceRuleBtn = document.getElementById('addDeviceRuleBtn');

const simBrandInput = document.getElementById('simBrand');
const simEnvInput = document.getElementById('simEnv');
const simManufacturerInput = document.getElementById('simManufacturer');
const simulateBtn = document.getElementById('simulateBtn');
const simulateResultPre = document.getElementById('simulateResult');

// UI: render da config atual --------------------------------

function renderCurrentContext() {
  currentEnvBadge.textContent = `Ambiente: ${state.currentEnv} / Brand: ${state.currentBrand}`;

  const config = getCurrentConfig();

  rolloutActiveCheckbox.checked = config.rolloutActive;
  percentV4Input.value = config.percentV4;

  // Estratégia
  strategyRadios.forEach((r) => {
    r.checked = r.value === config.strategy;
  });

  gradualConfigDiv.classList.toggle('hidden', config.strategy !== 'gradual');

  // Labels rápidos
  rolloutStatusLabel.textContent = config.rolloutActive ? 'Ativo' : 'Inativo';

  let strategyText = '';
  if (config.strategy === 'allV3') strategyText = '100% V3 (React)';
  if (config.strategy === 'allV4')
    strategyText = '100% V4 (LightningJS + SolidJS)';
  if (config.strategy === 'gradual')
    strategyText = `Gradual: ${config.percentV4}% V4 / ${
      100 - config.percentV4
    }% V3`;
  strategyLabel.textContent = strategyText || '-';

  lastUpdateLabel.textContent = formatDate(config.lastUpdate);

  renderDeviceRules(config.deviceRules);
}

function renderDeviceRules(rules) {
  deviceRulesTableBody.innerHTML = '';
  if (!rules || rules.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 4;
    td.textContent = 'Nenhuma regra de device configurada.';
    td.style.color = '#9ca3af';
    tr.appendChild(td);
    deviceRulesTableBody.appendChild(tr);
    return;
  }

  rules.forEach((rule, index) => {
    const tr = document.createElement('tr');

    const tdManufacturer = document.createElement('td');
    tdManufacturer.textContent = rule.manufacturer;

    const tdVersion = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = `badge ${rule.version === 4 ? 'v4' : 'v3'}`;
    badge.textContent = `V${rule.version}`;
    tdVersion.appendChild(badge);

    const tdPercent = document.createElement('td');
    tdPercent.textContent = `${rule.percentV4 ?? 0}%`;

    const tdActions = document.createElement('td');
    const removeBtn = document.createElement('button');
    removeBtn.className = 'btn secondary';
    removeBtn.textContent = 'Remover';
    removeBtn.addEventListener('click', () => {
      const config = getCurrentConfig();
      config.deviceRules.splice(index, 1);
      config.lastUpdate = new Date();
      renderCurrentContext();
    });
    tdActions.appendChild(removeBtn);

    tr.appendChild(tdManufacturer);
    tr.appendChild(tdVersion);
    tr.appendChild(tdPercent);
    tr.appendChild(tdActions);

    deviceRulesTableBody.appendChild(tr);
  });
}

// Eventos ---------------------------------------------------

envSelect.addEventListener('change', () => {
  state.currentEnv = envSelect.value;
  renderCurrentContext();
});

brandSelect.addEventListener('change', () => {
  state.currentBrand = brandSelect.value;
  renderCurrentContext();
});

loadConfigBtn.addEventListener('click', async () => {
  // Futuro: buscar config real do backend de rollout para env+brand
  // Ex:
  // const response = await fetch(`https://.../rollout/config?env=${state.currentEnv}&brand=${state.currentBrand}`);
  // state.configs[getConfigKey(...)] = await response.json();
  renderCurrentContext();
});

strategyRadios.forEach((radio) => {
  radio.addEventListener('change', () => {
    const config = getCurrentConfig();
    config.strategy = document.querySelector(
      'input[name="strategy"]:checked',
    ).value;
    gradualConfigDiv.classList.toggle(
      'hidden',
      config.strategy !== 'gradual',
    );
  });
});

percentV4Input.addEventListener('input', () => {
  const value = Number(percentV4Input.value || 0);
  const safeValue = Math.min(Math.max(value, 0), 100);
  percentV4Input.value = safeValue;
});

saveConfigBtn.addEventListener('click', async () => {
  const config = getCurrentConfig();
  config.rolloutActive = rolloutActiveCheckbox.checked;
  config.strategy = document.querySelector(
    'input[name="strategy"]:checked',
  ).value;
  config.percentV4 = Number(percentV4Input.value || 0);
  config.lastUpdate = new Date();

  // Futuro: enviar config para backend de rollout
  // await fetch('https://.../rollout/config', { method: 'POST', body: JSON.stringify({...}) })

  alert(
    'Configuração salva em memória (mock). Integração com backend virá em outra etapa.',
  );
  renderCurrentContext();
});

rollbackBtn.addEventListener('click', () => {
  const confirmed = confirm(
    `Confirmar rollback rápido?\n\nBrand: ${state.currentBrand}\nAmbiente: ${state.currentEnv}\nA estratégia será forçada para 100% V3.`,
  );
  if (!confirmed) return;

  const config = getCurrentConfig();
  config.rolloutActive = true;
  config.strategy = 'allV3';
  config.percentV4 = 0;
  config.lastUpdate = new Date();

  // Futuro: avisar backend de rollback

  renderCurrentContext();
});

// Adição de regra de device (simples via prompt) -------------

addDeviceRuleBtn.addEventListener('click', () => {
  const manufacturer = prompt('Manufacturer (ex: Samsung, LG):');
  if (!manufacturer) return;

  const versionStr = prompt('Versão para este manufacturer (3 ou 4):', '4');
  const version = Number(versionStr);
  if (![3, 4].includes(version)) {
    alert('Versão inválida. Use 3 ou 4.');
    return;
  }

  const percentStr = prompt(
    'Percentual de usuários deste manufacturer na V4 (0–100):',
    '100',
  );
  const percent = Math.min(Math.max(Number(percentStr || 0), 0), 100);

  const config = getCurrentConfig();
  config.deviceRules.push({
    manufacturer,
    version,
    percentV4: percent,
  });
  config.lastUpdate = new Date();

  renderCurrentContext();
});

// Simulador de resposta --------------------------------------

// Regras mockadas alinhadas ao documento:
// - Brand GRACAPLAY sempre V4, independente de rollout.
// - Se rolloutActive === false:
//   * V3: continua em V3 (fallback seguro) -> aqui representamos como version: 3.
// - Se houver regra de manufacturer, usa ela.
// - Senão, usa estratégia geral (allV3 / allV4 / gradual).

function simulateRolloutDecision(env, brand, manufacturer) {
  const upperBrand = brand.toUpperCase();

  // White Label Graça Play sempre V4
  if (upperBrand === 'GRACAPLAY') {
    return {
      rolloutActive: true,
      version: 4,
      reason: 'White Label Graça Play (sempre V4, ignora validação)',
    };
  }

  state.currentEnv = env;
  state.currentBrand = brand;
  const config = getCurrentConfig();

  // rolloutActive false -> fallback seguro
  if (!config.rolloutActive) {
    return {
      rolloutActive: false,
      version: 3,
      reason:
        'rolloutActive === false (fallback seguro para V3, sem redirecionar para V4)',
    };
  }

  // Regra específica por manufacturer
  const deviceRule = config.deviceRules.find(
    (r) =>
      r.manufacturer &&
      manufacturer &&
      r.manufacturer.toLowerCase() === manufacturer.toLowerCase(),
  );
  if (deviceRule) {
    return {
      rolloutActive: true,
      version: deviceRule.version,
      reason: `Regra específica para manufacturer=${manufacturer}`,
    };
  }

  // Estratégia geral
  if (config.strategy === 'allV3') {
    return {
      rolloutActive: true,
      version: 3,
      reason: 'Estratégia geral: 100% V3',
    };
  }

  if (config.strategy === 'allV4') {
    return {
      rolloutActive: true,
      version: 4,
      reason: 'Estratégia geral: 100% V4',
    };
  }

  // Gradual: em produção seria baseado em usuário; aqui mock simples
  const chosenVersion = config.percentV4 > 0 ? 4 : 3;
  return {
    rolloutActive: true,
    version: chosenVersion,
    reason: `Estratégia gradual: ${config.percentV4}% V4 (mock, sem sorteio real por usuário)`,
  };
}

simulateBtn.addEventListener('click', () => {
  const env = (simEnvInput.value || state.currentEnv || 'PROD').toUpperCase();
  const brand = (
    simBrandInput.value ||
    state.currentBrand ||
    'WATCH'
  ).toUpperCase();
  const manufacturer = simManufacturerInput.value || 'Generic';

  const result = simulateRolloutDecision(env, brand, manufacturer);

  const payload = {
    rolloutActive: result.rolloutActive,
    version: result.version,
    _meta: {
      env,
      brand,
      manufacturer,
      reason: result.reason,
    },
  };

  simulateResultPre.textContent = JSON.stringify(payload, null, 2);
});

// Inicialização ----------------------------------------------

function init() {
  state.currentEnv = envSelect.value;
  state.currentBrand = brandSelect.value;

  simEnvInput.value = state.currentEnv;
  simBrandInput.value = state.currentBrand;

  renderCurrentContext();
}

document.addEventListener('DOMContentLoaded', init);
