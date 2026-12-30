import type { ActivatedRouteSnapshot, DetachedRouteHandle, Route, RouteReuseStrategy } from '@angular/router';

export class RecreateOnParamReuseStrategy implements RouteReuseStrategy {
  shouldDetach(): boolean { return false; }
  store(): void { return; }
  shouldAttach(): boolean { return false; }
  retrieve(): DetachedRouteHandle | null { return null; }

  shouldReuseRoute(future: ActivatedRouteSnapshot, current: ActivatedRouteSnapshot): boolean {
    if (future.routeConfig !== current.routeConfig) return false;
    const route = future.routeConfig as Route | null;
    if (route?.data?.['recreateOnParamChange']) {
      return future.paramMap.get('novelId') === current.paramMap.get('novelId');
    }
    return true;
  }
}
