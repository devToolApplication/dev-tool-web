const ROOT = '/workflow';

export const WORKFLOW_ROUTES = {
  flows: `${ROOT}/flows`,
  flow: (key: string): [string, string] => [`${ROOT}/flows`, key],
} as const;
