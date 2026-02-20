// src/rollout-state.js

// Estado global simples em memória
const state = {
  currentEnv: 'PROD',
  currentBrand: 'WATCH',
  configs: {} // chave: `${env}|${brand}` -> RolloutConfig
};

function makeKey(env, brand) {
  return `${env.toUpperCase()}|${brand.toUpperCase()}`;
}

function getDefaultConfig() {
  return {
    rolloutActive: false,
    strategy: 'allV3', // 'allV3' | 'allV4' | 'gradual'
    percentV4: 0,
    deviceRules: [],
    lastUpdate: null
  };
}

export function setCurrentContext(env, brand) {
  state.currentEnv = env;
  state.currentBrand = brand;
}

export function getCurrentContext() {
  return { env: state.currentEnv, brand: state.currentBrand };
}

export function getConfig(env, brand) {
  const key = makeKey(env, brand);
  if (!state.configs[key]) {
    state.configs[key] = getDefaultConfig();
  }
  return state.configs[key];
}

export function updateConfig(env, brand, partial) {
  const cfg = getConfig(env, brand);
  Object.assign(cfg, partial);
  cfg.lastUpdate = new Date();
  return cfg;
}

export function removeDeviceRule(env, brand, index) {
  const cfg = getConfig(env, brand);
  cfg.deviceRules.splice(index, 1);
  cfg.lastUpdate = new Date();
}

export function addDeviceRule(env, brand, rule) {
  const cfg = getConfig(env, brand);
  cfg.deviceRules.push(rule);
  cfg.lastUpdate = new Date();
}

/**
 * Coração da decisão de rollout.
 * NÃO conhece nada de HTML nem de contrato HTTP.
 *
 * @returns { rollOutActive: boolean, version: 3|4|null, reason: string }
 */
export function resolveRolloutDecision(env, brand, manufacturer) {
  const brandUpper = brand.toUpperCase();
  const envUpper = env.toUpperCase();
  const manufacturerNorm = (manufacturer || '').trim().toLowerCase();

  // Regra especial: GraçaPlay sempre V4
  if (brandUpper === 'GRACAPLAY') {
    return {
      rolloutActive: true,
      version: 4,
      reason: 'White label Graça Play: sempre atendida pela V4 (ignora fluxo de validação).'
    };
  }

  const cfg = getConfig(envUpper, brandUpper);

  // Rollout inativo → fallback seguro para V3
  if (!cfg.rolloutActive) {
    return {
      rolloutActive: false,
      version: null, // contrato diz: front ignora version quando rolloutActive=false
      reason:
        'rolloutActive=false: V3 permanece V3; V4 deve redirecionar para V3 (fallback seguro).'
    };
  }

  // 1) Regras específicas por manufacturer têm prioridade
  if (manufacturerNorm) {
    const match = cfg.deviceRules.find(
      (r) => r.manufacturer.toLowerCase() === manufacturerNorm
    );
    if (match) {
      return {
        rolloutActive: true,
        version: match.version,
        reason: `Regra específica para manufacturer="${match.manufacturer}" (version=${match.version}, percentV4=${match.percentV4}%).`
      };
    }
  }

  // 2) Estratégia geral
  if (cfg.strategy === 'allV3') {
    return {
      rolloutActive: true,
      version: 3,
      reason: 'Estratégia geral: 100% V3 (allV3).'
    };
  }

  if (cfg.strategy === 'allV4') {
    return {
      rolloutActive: true,
      version: 4,
      reason: 'Estratégia geral: 100% V4 (allV4).'
    };
  }

  // 3) Gradual
  if (cfg.strategy === 'gradual') {
    const p = Number(cfg.percentV4) || 0;
    // MVP simplificado: se percentV4 > 0, devolve V4; caso contrário, V3.
    if (p <= 0) {
      return {
        rolloutActive: true,
        version: 3,
        reason: 'Estratégia gradual com percentV4=0 → 100% V3.'
      };
    }
    if (p >= 100) {
      return {
        rolloutActive: true,
        version: 4,
        reason: 'Estratégia gradual com percentV4=100 → 100% V4.'
      };
    }
    return {
      rolloutActive: true,
      version: 4,
      reason: `Estratégia gradual: ${p}% dos usuários devem ir para V4 (MVP simplificado).`
    };
  }

  // fallback defensivo
  return {
    rolloutActive: true,
    version: 3,
    reason:
      'Configuração desconhecida ou inválida; aplicando fallback seguro para V3.'
  };
}
