import { RouteRecordRaw } from 'vue-router';
import configMapRoutes from '/@/views/device/configMap/routes';

// 设备管理相关路由
export const deviceRoutes: RouteRecordRaw = {
  path: '/device',
  name: 'device',
  component: () => import('/@/layout/routerView/parent.vue'),
  redirect: '/device/map',
  meta: {
    title: '设备管理',
    isLink: '',
    isHide: false,
    isKeepAlive: true,
    isAffix: false,
    isIframe: false,
    auth: ['base'],
    icon: 'iconfont icon-diannao',
  },
  children: [
    // 地图展示路由
    {
      path: '/device/map',
      name: 'deviceMap',
      component: () => import('/@/views/device/map/index.vue'),
      meta: {
        title: '地图展示',
        isLink: '',
        isHide: false,
        isKeepAlive: true,
        isAffix: false,
        isIframe: false,
        auth: ['base'],
        icon: 'iconfont icon-ditu',
      }
    },
    // 配置管理路由
    ...configMapRoutes
  ]
}; 