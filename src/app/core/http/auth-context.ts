import { HttpContextToken } from '@angular/common/http';

/** Request chạy nền (không do người dùng bấm): 401 chỉ là lỗi của request, không đăng xuất cả app. */
export const SKIP_UNAUTHORIZED_LOGOUT = new HttpContextToken<boolean>(() => false);
