/** Tiền tố selector component của feature: `js-`. */
export const JOB_SCHEDULER_SELECTOR_PREFIX = 'js';

const ROOT = '/job-scheduler';

/** Đường dẫn các màn Job Scheduler. */
export const JOB_SCHEDULER_ROUTES = {
  root: ROOT,
  jobs: `${ROOT}/jobs`,
  services: `${ROOT}/services`,
} as const;
