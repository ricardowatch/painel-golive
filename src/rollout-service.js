// src/rollout-service.js
import { resolveRolloutDecision } from './rollout-state.js';

/**
 * Simula a resposta da API GET /app-version/rollout/check
 * no formato de contrato combinado com backend.
 *
 * @param {object} params
 * @param {string} params.env
 * @param {string} params.brand
 * @param {string} params.deviceType
 * @param {string} params.manufacturer
 */
export function simulateRolloutCheck({ env, brand, deviceType, manufacturer }) {
  const decision = resolveRolloutDecision(env, brand, manufacturer);
  const baseMeta = {
    env: env.toUpperCase(),
    brand: brand.toUpperCase(),
    device_type: deviceType || 'tv',
    manufacturer: manufacturer || '',
    reason: decision.reason
  };

  // Contrato: se rolloutActive === false, front ignora version → não enviamos
  if (!decision.rolloutActive) {
    return {
      error: false,
      message: 'No active rollout',
      data: {
        rolloutActive: false
      },
      _meta: baseMeta
    };
  }

  return {
    error: false,
    message: 'OK',
    data: {
      rolloutActive: true,
      ...(typeof decision.version === 'number'
        ? { version: decision.version }
        : {})
    },
    _meta: baseMeta
  };
}
