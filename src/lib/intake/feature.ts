import "server-only";
export const intakeFeatureEnabled=process.env.JA_INTAKE_FEATURE_ENABLED==="true" &&
 process.env.JA_INTAKE_ALLOWED_ENVIRONMENT==="isolated-homologation";
