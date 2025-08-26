import type { ModelInfo } from '../types/mapConfig';

/**
 * 模型数据
 */
export const modelData: ModelInfo[] = [
  {
    id: "model1",
    name: "weinan",
    type: "tileset",
    url: "/model/weinan/tileset.json",
    position: {
      longitude: 119.80,
      latitude: 30.25,
      height: 0
    },
    scale: 1.0,
    initialHeight: 0,
    visible: true
  },
  {
    id: "model2",
    name: "无人机模型",
    type: "glb",
    url: "/model/glb/CesiumDrone.glb",
    position: {
      longitude: 119.85,
      latitude: 30.20,
      height: 10
    },
    rotation: {
      heading: 45,
      pitch: 0,
      roll: 0
    },
    scale: 10.0,
    visible: true
  },
  {
    id: "model3",
    name: "激光点云数据",
    type: "pointcloud",
    url: "/model/pointcloud/pointcloud-1/tileset.json", // 点云数据路径
    position: {
      longitude: 119.90,
      latitude: 30.23,
      height: 0
    },
    scale: 1.0,
    initialHeight: 0,
    visible: true
  },
  {
    id: "model4",
    name: "无人机UAV",
    type: "glb",
    url: "/model/glb/UAV.glb", // 使用本地UAV模型替代b3dm
    position: {
      longitude: 119.83,
      latitude: 30.26,
      height: 0
    },
    rotation: {
      heading: 90,
      pitch: 0,
      roll: 0
    },
    scale: 1.0,
    visible: true
  },
  {
    id: "model5",
    name: "城市模型",
    type: "glb",
    url: "/model/glb/city.glb",
    position: {
      longitude: 119.82,
      latitude: 30.22,
      height: 0
    },
    rotation: {
      heading: 0,
      pitch: 0,
      roll: 0
    },
    scale: 5.0,
    visible: true
  }
]; 