import { RouteRecordRaw } from 'vue-router';

const configMapRoutes: RouteRecordRaw[] = [
  {
    path: '/device/configMap',
    name: 'ConfigMapIndex',
    component: () => import('./index.vue'),
    meta: {
      title: '项目配置管理',
      isLink: '',
      isHide: false,
      isKeepAlive: true,
      isAffix: false,
      isIframe: false,
      icon: 'iconfont icon-ditu'
    }
  },
  {
    path: '/device/configMap/create',
    name: 'CreateProject',
    component: () => import('./ProjectCreate.vue'),
    meta: {
      title: '创建新项目',
      isLink: '',
      isHide: true,
      isKeepAlive: false,
      isAffix: false,
      isIframe: false
    }
  },
  {
    path: '/device/configMap/edit/:id',
    name: 'EditProject',
    component: () => import('./ProjectCreate.vue'),
    meta: {
      title: '编辑项目',
      isLink: '',
      isHide: true,
      isKeepAlive: false,
      isAffix: false,
      isIframe: false
    }
  }
];

export default configMapRoutes; 