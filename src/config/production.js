const configuredProduction = false;

export const production = configuredProduction === undefined
  ? process.env.NODE_ENV === 'production'
  : configuredProduction === 'true';