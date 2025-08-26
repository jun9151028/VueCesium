// 地图配置类型定义
export interface MapConfig {
  projectId: string;
  projectName: string;
  description?: string;
  mapOptions: {
    center: {
      longitude: number;
      latitude: number;
      height: number;
    }
  };
  features: {
    cameras?: {
      enabled: boolean;
      data?: any[];
    };
    tracks?: {
      enabled: boolean;
      data?: any[];
    };
    models?: {
      enabled: boolean;
      data?: ModelInfo[];
    };
    areas?: {
      enabled: boolean;
      data?: any[];
    };
  };
}

// 模型信息类型定义
export interface ModelInfo {
  id: string;
  name: string;
  type: 'glb' | 'tileset' | 'pointcloud' | 'b3dm';
  url: string;
  position?: {
    longitude: number;
    latitude: number;
    height: number;
  };
  rotation?: {
    heading: number;
    pitch: number;
    roll: number;
  };
  scale?: number;
  initialHeight?: number;
  visible?: boolean;
} 