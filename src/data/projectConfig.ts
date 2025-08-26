import { MapConfig } from '../types/mapConfig';
import { cameraData } from './cameraData';
import { trackData } from './trackData';
import { modelData } from './modelData';
import { areaData } from './areaData';

/**
 * 预定义项目配置
 */
export const projectConfigs: Record<string, MapConfig> = {
  // 只有摄像头
  "cameras-only": {
    projectId: "cameras-only",
    projectName: "测试1(cameras-only)",
    mapOptions: {
      center: {
        longitude: 120.61,
        latitude: 28.48,
        height: 5000
      }
    },
    features: {
      cameras: {
        enabled: true,
        data: cameraData
      },
      tracks: {
        enabled: false
      },
      models: {
        enabled: false
      },
      areas: {
        enabled: false
      }
    }
  },
  
  // 只有轨迹
  "tracks-only": {
    projectId: "tracks-only",
    projectName: "测试2(tracks-only)",
    mapOptions: {
      center: {
        longitude: 119.85,
        latitude: 30.27,
        height: 20000
      }
    },
    features: {
      cameras: {
        enabled: false
      },
      tracks: {
        enabled: true,
        data: trackData
      },
      models: {
        enabled: false
      },
      areas: {
        enabled: false
      }
    }
  },
  
  // 只有模型(tileset和点云)
  "model-only": {
    projectId: "model-only",
    projectName: "测试3(models)",
    mapOptions: {
      center: {
        longitude: 119.80,
        latitude: 30.25,
        height: 5000
      }
    },
    features: {
      cameras: {
        enabled: false
      },
      tracks: {
        enabled: false
      },
      models: {
        enabled: true,
        data: [modelData[0], modelData[2], modelData[4]]
      },
      areas: {
        enabled: false
      }
    }
  },
  
  // GLB模型展示项目
  "glb-models": {
    projectId: "glb-models",
    projectName: "测试4(GLB)",
    mapOptions: {
      center: {
        longitude: 119.85,
        latitude: 30.20,
        height: 1000
      } 
    },
    features: {
      cameras: {
        enabled: false
      },
      tracks: {
        enabled: false
      },
      models: {
        enabled: true,
        data: [modelData[1]] // 只显示GLB模型
      },
      areas: {
        enabled: false
      }
    }
  },
  
  // 点云数据展示项目
  "pointcloud": {
    projectId: "pointcloud",
    projectName: "测试5(点云)",
    mapOptions: {
      center: {
        longitude: 119.90,
        latitude: 30.23,
        height: 1000
      }
    },
    features: {
      cameras: {
        enabled: false
      },
      tracks: {
        enabled: false
      },
      models: {
        enabled: true,
        data: [modelData[2]] // 只显示点云数据
      },
      areas: {
        enabled: false
      }
    }
  },
  
  // 完整项目
  "complete": {
    projectId: "complete",
    projectName: "测试6",
    mapOptions: {
      center: {
        longitude: 120.0,
        latitude: 29.5,
        height: 500000
      }
    },
    features: {
      cameras: {
        enabled: true,
        data: cameraData
      },
      tracks: {
        enabled: true,
        data: trackData
      },
      models: {
        enabled: true,
        data: modelData
      },
      areas: {
        enabled: true,
        data: areaData
      }
    }
  },

}; 