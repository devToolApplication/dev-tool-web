import { MonoTypeOperatorFunction, retry } from 'rxjs';

/** Đọc lại vì một sự kiện mà hỏng thì không có nhịp polling nào cứu, nên tự thử lại vài lần rồi thôi. */
export const RELOAD_RETRY_DELAY_MS = 5000;

export function retryReload<T>(): MonoTypeOperatorFunction<T> {
  return retry({ count: 3, delay: RELOAD_RETRY_DELAY_MS });
}
