import { Router } from 'vue-router';
import { deviceRoutes } from './deviceRoutes';

/**
 * 添加设备相关路由
 * 直接调用router.addRoute添加路由
 */
export function setupDeviceRoutes(router: Router) {
  // 添加设备路由
  router.addRoute(deviceRoutes);
}

/**
 * 清除设备相关路由
 * 在重置路由时调用
 */
export function clearDeviceRoutes(router: Router) {
  // 如果路由已添加，则移除
  if (router.hasRoute(deviceRoutes.name as string)) {
    router.removeRoute(deviceRoutes.name as string);
  }
} 