import "server-only";

/** Homologação somente: jamais habilitar no ambiente principal sem revisão formal. */
export const trainingFeatureEnabled = process.env.JA_TRAINING_FEATURE_ENABLED === "true" &&
  process.env.JA_TRAINING_ALLOWED_ENVIRONMENT === "isolated-homologation";
