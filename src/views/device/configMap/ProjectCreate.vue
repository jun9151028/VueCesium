<template>
  <div class="project-create">
    <!-- 页面标题栏 -->
    <div class="page-header">
      <h1>{{ isEdit ? '编辑项目' : '创建新项目' }}</h1>
      <div class="actions">
        <button @click="goBack" class="btn cancel-btn">取消</button>
        <button @click="saveProject" class="btn save-btn">保存项目</button>
      </div>
    </div>
    
    <!-- 地图容器 -->
    <div class="map-container">
      <div id="cesiumContainer" class="cesium-container"></div>
      <div id="loadingOverlay" v-if="loading">
        <div class="spinner"></div>
        <div class="loading-text">加载中...</div>
      </div>
      
      <!-- 左侧控制面板 -->
      <SideControlPanel 
        :project="project" 
        :viewer="viewer"
        @open-module="openModuleConfig"
        @locate-on-map="startPickingLocationForProject"
        @fly-to="setDefaultView"
      />
      
      <!-- 模块配置浮动窗口 -->
      <ModuleConfigPanel
        v-if="activeModule"
        :project="project"
        :active-module="activeModule"
        :viewer="viewer"
        @close="closeModuleConfig"
        @add-camera="addCamera"
        @edit-camera="editCamera"
        @locate-camera="locateCamera"
        @remove-camera="removeCamera"
        @upload-track-data="uploadTrackData"
        @locate-track="locateTrack"
        @remove-track="removeTrack"
        @add-model="addModel"
        @edit-model="editModel"
        @locate-model="locateModel"
        @remove-model="removeModel"
        @draw-area="drawArea"
        @edit-area="editArea"
        @locate-area="locateArea"
        @remove-area="removeArea"
      />
    </div>
  </div>

  <!-- 摄像头编辑/添加弹窗 -->
  <CameraEditDialog
    v-model:visible="editingCamera" 
    :camera-data="cameraForm"
    :is-edit="editingCameraIndex !== null"
    @save="saveCameraEdit"
    @cancel="editingCamera = false"
    @pick-location="startPickingLocation"
  />
  
  <!-- 模型编辑/添加弹窗 -->
  <ModelEditDialog
    v-model:visible="editingModel" 
    :model-data="modelForm"
    :is-edit="editingModelIndex !== null"
    @save="saveModelEdit"
    @cancel="editingModel = false"
    @pick-location="startPickingLocationForModel"
  />
  
  <!-- 区域编辑/添加弹窗 -->
  <AreaEditDialog
    v-model:visible="editingArea" 
    :area-data="areaForm as any"
    :is-edit="editingAreaIndex !== null"
    @save="saveAreaEdit"
    @cancel="editingArea = false"
    @draw-area="startDrawingArea"
  />
  
  <!-- 坐标选择器组件 -->
  <CoordinatePicker 
    v-if="isPickingLocation" 
    :viewer="viewer" 
    :multiple-points="false"
    @pick-complete="handleLocationPicked"
    @pick-started="handlePickStarted"
  />
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, onUnmounted, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import * as Cesium from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import CoordinatePicker from './components/CoordinatePicker.vue';
import SideControlPanel from './components/SideControlPanel.vue';
import ModuleConfigPanel from './components/ModuleConfigPanel.vue';
import CameraEditDialog from './components/CameraEditDialog.vue';
import ModelEditDialog from './components/ModelEditDialog.vue';
import AreaEditDialog from './components/AreaEditDialog.vue';
import type { MapConfig } from '/@/types/mapConfig';

// 坐标点接口
interface Coordinate {
  longitude: number;
  latitude: number;
  height: number;
}

const router = useRouter();
const route = useRoute();

const loading = ref(true);
const viewer = ref<Cesium.Viewer | null>(null);
const activeModule = ref<'cameras' | 'tracks' | 'models' | 'areas' | null>(null);

// 摄像头编辑状态
const editingCamera = ref(false);
const editingCameraIndex = ref<number | null>(null);
const cameraForm = reactive({
  Id: '',
  Name: '',
  CameraType: '球机',
  ProjectId: '',
  DeviceSN: '',
  VideoURL: '',
  Remark: '',
  geometry: {
    coordinates: [119.85, 30.20, 0]
  }
});

// 模型编辑状态
const editingModel = ref(false);
const editingModelIndex = ref<number | null>(null);
const modelForm = reactive({
  id: '',
  name: '',
  type: 'glb',
  url: '',
  position: {
    longitude: 119.85,
    latitude: 30.20,
    height: 0
  },
  scale: {
    x: 1.0,
    y: 1.0,
    z: 1.0
  },
  rotation: {
    x: 0,
    y: 0,
    z: 0
  }
});

// 区域编辑状态
const editingArea = ref(false);
const editingAreaIndex = ref<number | null>(null);
const areaForm = reactive({
  id: '',
  name: '',
  geometry: {
    type: 'Polygon',
    coordinates: []
  },
  style: {
    fillColor: '#3498db',
    fillOpacity: 0.5,
    outlineColor: '#ffffff',
    outlineWidth: 2
  }
});

// 检查是否是编辑模式
const isEdit = computed(() => route.path.includes('/edit/'));
const projectId = computed(() => route.params.id?.toString() || '');

// 空白项目模板
const emptyProject: MapConfig = {
  projectId: '',
  projectName: '',
  mapOptions: {
    center: {
      longitude: 119.85,
      latitude: 30.20,
      height: 5000
    }
  },
  features: {
    cameras: {
      enabled: false,
      data: []
    },
    tracks: {
      enabled: false,
      data: []
    },
    models: {
      enabled: false,
      data: []
    },
    areas: {
      enabled: false,
      data: []
    }
  }
};

// 项目数据
const project = reactive<MapConfig>({...emptyProject});

// 打开指定模块
const openModuleConfig = (moduleName: 'cameras' | 'tracks' | 'models' | 'areas') => {
  ensureFeaturesExist();
  // 确保该模块已启用
  if (project.features && project.features[moduleName]) {
    project.features[moduleName].enabled = true;
  }
  activeModule.value = moduleName;
};

// 关闭模块配置面板
const closeModuleConfig = () => {
  activeModule.value = null;
};

// 摄像头相关方法
const addCamera = () => {
  // 重置表单
  Object.assign(cameraForm, {
    Id: '',
    Name: '',
    CameraType: '球机',
    ProjectId: '',
    DeviceSN: '',
    VideoURL: '',
    Remark: '',
    geometry: {
      coordinates: [119.85, 30.20, 0]
    }
  });
  
  editingCameraIndex.value = null;
  editingCamera.value = true;
};

const editCamera = (index: number) => {
  ensureFeaturesExist();
  
  if (project.features?.cameras?.data && project.features.cameras.data[index]) {
    // 复制数据到表单
    Object.assign(cameraForm, JSON.parse(JSON.stringify(project.features.cameras.data[index])));
    
    // 确保geometry存在
    if (!cameraForm.geometry) {
      cameraForm.geometry = { coordinates: [119.85, 30.20, 0] };
    }
    
    editingCameraIndex.value = index;
    editingCamera.value = true;
  }
};

const removeCamera = (index: number) => {
  if (confirm('确定删除此摄像头?')) {
    ensureFeaturesExist();
    if (project.features?.cameras?.data) {
      project.features.cameras.data.splice(index, 1);
    }
  }
};

const locateCamera = (camera: any) => {
  if (!viewer.value || !camera.geometry || !camera.geometry.coordinates) return;
  
  // 飞行到摄像头位置
  viewer.value.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(
      camera.geometry.coordinates[0],
      camera.geometry.coordinates[1],
      camera.geometry.coordinates[2] || 500
    ),
    orientation: {
      heading: Cesium.Math.toRadians(0),
      pitch: Cesium.Math.toRadians(-50),
      roll: 0
    },
    duration: 1.5
  });
};

const saveCameraEdit = (formData: any) => {
  // 确保features存在
  ensureFeaturesExist();
  
  if (editingCameraIndex.value !== null) {
    // 更新现有摄像头
    if (project.features?.cameras?.data) {
      project.features.cameras.data[editingCameraIndex.value] = formData;
    }
  } else {
    // 添加新摄像头
    if (!project.features?.cameras) {
      project.features.cameras = {
        enabled: true,
        data: []
      };
    }
    if (!project.features.cameras.data) {
      project.features.cameras.data = [];
    }
    project.features.cameras.data.push(formData);
  }
  
  // 重置状态
  editingCameraIndex.value = null;
};

// 轨迹相关方法
const uploadTrackData = () => {
  alert('上传轨迹数据功能开发中...');
  // TODO: 实现轨迹数据上传
};

const removeTrack = (deviceId: string) => {
  if (confirm(`确定删除设备 ${deviceId} 的轨迹数据?`)) {
    ensureFeaturesExist();
    if (project.features?.tracks?.data) {
      const newData = project.features.tracks.data.filter(point => point.DeviceId !== deviceId);
      project.features.tracks.data = newData;
    }
  }
};

const locateTrack = (track: any) => {
  if (!viewer.value) return;
  ensureFeaturesExist();
  
  // 查找设备的所有轨迹点
  if (project.features?.tracks?.data) {
    const trackPoints = project.features.tracks.data.filter(
      point => point.DeviceId === track.deviceId
    );
    
    if (trackPoints.length > 0) {
      // 找到轨迹的边界
      const positions = trackPoints.map(point => {
        return Cesium.Cartesian3.fromDegrees(point.Longitude, point.Latitude, point.Height || 0);
      });
      
      // 计算包围球
      const boundingSphere = Cesium.BoundingSphere.fromPoints(positions);
      
      // 飞行到包围球
      viewer.value.camera.flyToBoundingSphere(boundingSphere, {
        duration: 1.5,
        offset: new Cesium.HeadingPitchRange(0, -Math.PI/4, boundingSphere.radius * 2)
      });
    }
  }
};

// 3D模型相关方法
const addModel = () => {
  // 重置表单
  Object.assign(modelForm, {
    id: '',
    name: '',
    type: 'glb',
    url: '',
    position: {
      longitude: 119.85,
      latitude: 30.20,
      height: 0
    },
    scale: {
      x: 1.0,
      y: 1.0,
      z: 1.0
    },
    rotation: {
      x: 0,
      y: 0,
      z: 0
    }
  });
  
  editingModelIndex.value = null;
  editingModel.value = true;
};

const editModel = (index: number) => {
  ensureFeaturesExist();
  
  if (project.features?.models?.data && project.features.models.data[index]) {
    // 复制数据到表单
    Object.assign(modelForm, JSON.parse(JSON.stringify(project.features.models.data[index])));
    
    // 确保必要的属性存在
    if (!modelForm.position) {
      modelForm.position = { longitude: 119.85, latitude: 30.20, height: 0 };
    }
    if (!modelForm.scale) {
      modelForm.scale = { x: 1.0, y: 1.0, z: 1.0 };
    }
    if (!modelForm.rotation) {
      modelForm.rotation = { x: 0, y: 0, z: 0 };
    }
    
    editingModelIndex.value = index;
    editingModel.value = true;
  }
};

const removeModel = (index: number) => {
  if (confirm('确定删除此3D模型?')) {
    ensureFeaturesExist();
    if (project.features?.models?.data) {
      project.features.models.data.splice(index, 1);
    }
  }
};

const locateModel = (model: any) => {
  if (!viewer.value || !model.position) return;
  
  // 飞行到模型位置
  viewer.value.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(
      model.position.longitude,
      model.position.latitude,
      model.position.height + 500
    ),
    orientation: {
      heading: Cesium.Math.toRadians(0),
      pitch: Cesium.Math.toRadians(-50),
      roll: 0
    },
    duration: 1.5
  });
};

// 区域相关方法
const drawArea = () => {
  // 重置表单
  Object.assign(areaForm, {
    id: '',
    name: '',
    geometry: {
      type: 'Polygon',
      coordinates: []
    },
    style: {
      fillColor: '#3498db',
      fillOpacity: 0.5,
      outlineColor: '#ffffff',
      outlineWidth: 2
    }
  });
  
  editingAreaIndex.value = null;
  editingArea.value = true;
};

const editArea = (index: number) => {
  ensureFeaturesExist();
  
  if (project.features?.areas?.data && project.features.areas.data[index]) {
    // 复制数据到表单
    Object.assign(areaForm, JSON.parse(JSON.stringify(project.features.areas.data[index])));
    
    // 确保geometry和style存在
    if (!areaForm.geometry) {
      areaForm.geometry = { type: 'Polygon', coordinates: [] };
    }
    if (!areaForm.style) {
      areaForm.style = {
        fillColor: '#3498db',
        fillOpacity: 0.5,
        outlineColor: '#ffffff',
        outlineWidth: 2
      };
    }
    
    editingAreaIndex.value = index;
    editingArea.value = true;
  }
};

const removeArea = (index: number) => {
  if (confirm('确定删除此区域?')) {
    ensureFeaturesExist();
    if (project.features?.areas?.data) {
      project.features.areas.data.splice(index, 1);
    }
  }
};

const locateArea = (area: any) => {
  if (!viewer.value || !area.geometry) return;
  
  // 针对不同的区域类型进行定位
  if (area.geometry.type === 'Polygon' && area.geometry.coordinates && area.geometry.coordinates.length > 0) {
    // 计算多边形中心点和边界
    const coords = area.geometry.coordinates[0];
    if (coords && coords.length > 2) {
      const positions = coords.map((coord: number[]) => {
        return Cesium.Cartesian3.fromDegrees(coord[0], coord[1]);
      });
      
      // 计算包围球
      const boundingSphere = Cesium.BoundingSphere.fromPoints(positions);
      
      // 飞行到包围球
      viewer.value.camera.flyToBoundingSphere(boundingSphere, {
        duration: 1.5,
        offset: new Cesium.HeadingPitchRange(0, -Math.PI/4, boundingSphere.radius * 2)
      });
    }
  } else if (area.geometry.type === 'Circle' && area.geometry.center) {
    // 飞行到圆形中心点
    viewer.value.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(
        area.geometry.center[0],
        area.geometry.center[1],
        area.geometry.radius * 2
      ),
      orientation: {
        heading: Cesium.Math.toRadians(0),
        pitch: Cesium.Math.toRadians(-50),
        roll: 0
      },
      duration: 1.5
    });
  } else if (area.geometry.type === 'Rectangle' && area.geometry.bounds) {
    // 计算矩形中心点和飞行高度
    const center = [
      (area.geometry.bounds.west + area.geometry.bounds.east) / 2,
      (area.geometry.bounds.south + area.geometry.bounds.north) / 2
    ];
    
    // 计算对角线长度作为高度
    const width = Math.abs(area.geometry.bounds.east - area.geometry.bounds.west);
    const height = Math.abs(area.geometry.bounds.north - area.geometry.bounds.south);
    const diagonalLength = Math.sqrt(width * width + height * height) * 111000; // 大致转换为米
    
    // 飞行到矩形中心
    viewer.value.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(
        center[0],
        center[1],
        diagonalLength
      ),
      orientation: {
        heading: Cesium.Math.toRadians(0),
        pitch: Cesium.Math.toRadians(-50),
        roll: 0
      },
      duration: 1.5
    });
  }
};

// 位置拾取状态
const isPickingLocation = ref(false);
const isPickingForProject = ref(false);
const isPickingForCamera = ref(false);
const isPickingForModel = ref(false);

// 区域绘制状态
const isDrawingArea = ref(false);
const drawingAreaType = ref<'Polygon' | 'Circle' | 'Rectangle'>('Polygon');

// 开始拾取项目中心点位置
const startPickingLocationForProject = () => {
  isPickingForProject.value = true;
  isPickingForCamera.value = false;
  isPickingForModel.value = false;
  isPickingLocation.value = true;
};

// 开始拾取摄像头位置
const startPickingLocation = () => {
  isPickingLocation.value = true;
  isPickingForCamera.value = true;
  isPickingForProject.value = false;
  isPickingForModel.value = false;
  
  // 临时隐藏摄像头编辑窗口
  editingCamera.value = false;
};

// 开始拾取模型位置
const startPickingLocationForModel = () => {
  isPickingLocation.value = true;
  isPickingForModel.value = true;
  isPickingForCamera.value = false;
  isPickingForProject.value = false;
  
  // 临时隐藏模型编辑窗口
  editingModel.value = false;
};

// 开始绘制区域
const startDrawingArea = (areaType: 'Polygon' | 'Circle' | 'Rectangle') => {
  isDrawingArea.value = true;
  drawingAreaType.value = areaType;
  
  // TODO: 实现区域绘制功能
  alert(`区域绘制功能正在开发中...(${areaType})`);
  
  // 测试数据
  if (areaType === 'Polygon') {
    areaForm.geometry = {
      type: 'Polygon',
      coordinates: [
        [
          [119.85, 30.20],
          [119.86, 30.20],
          [119.86, 30.21],
          [119.85, 30.21],
          [119.85, 30.20]
        ]
      ]
    } as any; // 使用类型断言
  } else if (areaType === 'Circle') {
    areaForm.geometry = {
      type: 'Circle',
      center: [119.85, 30.20],
      radius: 500
    } as any; // 使用类型断言
  } else if (areaType === 'Rectangle') {
    areaForm.geometry = {
      type: 'Rectangle',
      bounds: {
        west: 119.84,
        south: 30.19,
        east: 119.86,
        north: 30.21
      }
    } as any; // 使用类型断言
  }
  
  // 恢复编辑窗口
  editingArea.value = true;
  isDrawingArea.value = false;
};

// 处理位置选择完成
const handleLocationPicked = (pickedCoordinates: Coordinate[]) => {
  if (pickedCoordinates.length > 0) {
    const coord = pickedCoordinates[0];
    const coordinates = [coord.longitude, coord.latitude, coord.height];
    
    if (isPickingForCamera.value) {
      // 更新摄像头位置
      cameraForm.geometry = {
        coordinates: coordinates
      };
      // 重新显示编辑窗口
      editingCamera.value = true;
    } else if (isPickingForModel.value) {
      // 更新模型位置
      modelForm.position = {
        longitude: coordinates[0],
        latitude: coordinates[1],
        height: coordinates[2] || 0
      };
      // 重新显示编辑窗口
      editingModel.value = true;
    } else if (isPickingForProject.value) {
      // 更新项目中心点
      if (project.mapOptions && project.mapOptions.center) {
        project.mapOptions.center.longitude = coordinates[0];
        project.mapOptions.center.latitude = coordinates[1];
        project.mapOptions.center.height = coordinates[2] || 5000;
      }
    }
  }
  
  // 重置状态
  isPickingLocation.value = false;
  isPickingForCamera.value = false;
  isPickingForModel.value = false;
  isPickingForProject.value = false;
};

// 处理开始选择位置
const handlePickStarted = () => {
  // 可以添加一些视觉反馈
};

// 初始化Cesium地图
const initializeMap = async () => {
  try {
    // 延迟一下，确保DOM已渲染
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // 检查DOM是否存在
    const container = document.getElementById('cesiumContainer');
    if (!container) {
      alert('地图容器未找到，请刷新页面重试');
      return;
    }
    
    // 确保project.features初始化完成
    ensureFeaturesExist();
    
    // 初始化Cesium viewer
    Cesium.Ion.defaultAccessToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiI5YmU3MThmZi02Y2FhLTQyYTAtOTQ0Zi01NzA4N2U4YzQ1ZGMiLCJpZCI6NDYwNzYsImlhdCI6MTYxNTgyNzA4Nn0.xEuHEPrEGJnmFCIgk4k5KAZz99ogOWOt4hVJ7dAj1cI';

    // 根据Cesium版本选择合适的初始化方式
    try {
      // 尝试使用新版API
      if (typeof Cesium.Terrain !== 'undefined' && typeof Cesium.Terrain.fromWorldTerrain === 'function') {
        const terrain = Cesium.Terrain.fromWorldTerrain();
        viewer.value = new Cesium.Viewer('cesiumContainer', {
          animation: false, // 关闭动画控件
          timeline: false, // 关闭时间线
          geocoder: true,
          homeButton: true,
          navigationHelpButton: false,
          baseLayerPicker: true,
          scene3DOnly: false,
          infoBox: true,
          vrButton: false,
          fullscreenButton: true,
          shadows: true,
          terrain: terrain
        });
      } else {
        // 回退到基本配置
        viewer.value = new Cesium.Viewer('cesiumContainer', {
          animation: false, // 关闭动画控件
          timeline: false, // 关闭时间线
          geocoder: true,
          homeButton: true,
          navigationHelpButton: false,
          baseLayerPicker: true,
          scene3DOnly: false,
          infoBox: true,
          vrButton: false,
          fullscreenButton: true,
          shadows: true
        });
      }
    } catch (e) {
      // 如果出错，使用基本配置
      viewer.value = new Cesium.Viewer('cesiumContainer', {
        animation: false, // 关闭动画控件
        timeline: false, // 关闭时间线
        geocoder: true,
        homeButton: true,
        navigationHelpButton: false,
        baseLayerPicker: true,
        scene3DOnly: false,
        infoBox: true,
        vrButton: false,
        fullscreenButton: true,
        shadows: true
      });
    }

    // 隐藏版权信息
    try {
      const creditContainer = viewer.value?.cesiumWidget?.creditContainer as HTMLElement;
      if (creditContainer) {
        creditContainer.style.display = "none";
      }
    } catch (e) {
      // 忽略错误
    }

    // 启用光照
    viewer.value.scene.globe.enableLighting = true;

    // 移除InfoBox iframe的沙箱模式以允许视频播放
    if (viewer.value.infoBox && viewer.value.infoBox.frame) {
      const frame = viewer.value.infoBox.frame;
      frame.removeAttribute("sandbox");
      frame.src = "about:blank";
    }

    // 尝试加载OSM建筑
    try {
      if (typeof Cesium.createOsmBuildingsAsync === 'function') {
        const osmBuildingsTileset = await Cesium.createOsmBuildingsAsync();
        viewer.value.scene.primitives.add(osmBuildingsTileset);
      }
    } catch (e) {
      // 忽略错误，继续执行
    }

    loading.value = false;

    // 设置初始视角
    setDefaultView();
  } catch (error) {
    alert("初始化地图时出错，请刷新页面重试");
  }
};

// 设置默认视图
const setDefaultView = () => {
  if (!viewer.value) return;
  
  // 默认视图 - 中国中部
  viewer.value.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(
      project.mapOptions.center.longitude,
      project.mapOptions.center.latitude,
      project.mapOptions.center.height
    ),
    orientation: {
      heading: Cesium.Math.toRadians(0),
      pitch: Cesium.Math.toRadians(-45),
      roll: 0
    }
  });
};

// 获取项目数据（编辑模式）
const fetchProjectData = async () => {
  if (isEdit.value && projectId.value) {
    try {
      // 模拟API调用
      // 实际应用中这里应该是API调用
      // const response = await api.getProject(projectId.value);
      // Object.assign(project, response.data);
      
      // 模拟数据
      if (projectId.value === 'project1') {
        Object.assign(project, {
          projectId: 'project1',
          projectName: '城市监控项目',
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
              data: [
                { 
                  Id: 1, 
                  Name: '十字路口摄像头1',
                  geometry: { 
                    coordinates: [120.61, 28.48, 10] 
                  } 
                }
              ]
            },
            tracks: {
              enabled: true,
              data: []
            },
            models: {
              enabled: false,
              data: []
            },
            areas: {
              enabled: false,
              data: []
            }
          }
        });
      }
    } catch (error) {
      alert('获取项目数据失败，请重试');
    }
  }
};

// 返回上一页
const goBack = () => {
  router.push('/device/configMap');
};

// 保存项目
const saveProject = async () => {
  try {
    if (!project.projectName) {
      alert('请输入项目名称');
      return;
    }
    
    // 生成项目ID（新项目）
    if (!isEdit.value) {
      project.projectId = 'project_' + Date.now();
    }
    
    // 模拟API保存调用
    // 实际应用中这里应该是API调用
    // const response = await api.saveProject(project);
    
    alert('项目保存成功!');
    router.push('/device/configMap');
  } catch (error) {
    alert('保存失败，请重试');
  }
};

// 确保features的各部分存在
const ensureFeaturesExist = () => {
  if (!project.features) {
    project.features = {};
  }
  
  if (!project.features.cameras) {
    project.features.cameras = { enabled: false, data: [] };
  }
  
  if (!project.features.tracks) {
    project.features.tracks = { enabled: false, data: [] };
  }
  
  if (!project.features.models) {
    project.features.models = { enabled: false, data: [] };
  }
  
  if (!project.features.areas) {
    project.features.areas = { enabled: false, data: [] };
  }
};

// 保存模型编辑
const saveModelEdit = (formData: any) => {
  // 确保features存在
  ensureFeaturesExist();
  
  if (editingModelIndex.value !== null) {
    // 更新现有模型
    if (project.features?.models?.data) {
      project.features.models.data[editingModelIndex.value] = formData;
    }
  } else {
    // 添加新模型
    if (!project.features?.models) {
      project.features.models = {
        enabled: true,
        data: []
      };
    }
    if (!project.features.models.data) {
      project.features.models.data = [];
    }
    project.features.models.data.push(formData);
  }
  
  // 重置状态
  editingModelIndex.value = null;
};

// 保存区域编辑
const saveAreaEdit = (formData: any) => {
  // 确保features存在
  ensureFeaturesExist();
  
  if (editingAreaIndex.value !== null) {
    // 更新现有区域
    if (project.features?.areas?.data) {
      project.features.areas.data[editingAreaIndex.value] = formData;
    }
  } else {
    // 添加新区域
    if (!project.features?.areas) {
      project.features.areas = {
        enabled: true,
        data: []
      };
    }
    if (!project.features.areas.data) {
      project.features.areas.data = [];
    }
    project.features.areas.data.push(formData);
  }
  
  // 重置状态
  editingAreaIndex.value = null;
};

// 当组件挂载时
onMounted(async () => {
  // 初始化地图
  await initializeMap();
  
  // 如果是编辑模式，获取项目数据
  if (isEdit.value) {
    await fetchProjectData();
    // 更新地图视角
    setDefaultView();
  }
});

// 组件卸载前
onUnmounted(() => {
  if (viewer.value) {
    viewer.value.destroy();
    viewer.value = null;
  }
});
</script>

<style scoped>
/* 全局布局 */
.project-create {
  display: flex;
  flex-direction: column;
  height: 100vh;
  width: 100%;
  overflow: hidden;
}

.page-header {
  height: 50px;
  background-color: #2b2b2b;
  color: white;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 20px;
  z-index: 2;
}

.page-header h1 {
  margin: 0;
  font-size: 18px;
  font-weight: normal;
}

.map-container {
  flex: 1;
  position: relative;
  overflow: hidden;
}

/* Cesium 容器 */
.cesium-container {
  width: 100%;
  height: 100%;
  position: absolute;
  top: 0;
  left: 0;
}

/* 加载动画 */
#loadingOverlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.7);
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  z-index: 1000;
  color: white;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 4px solid rgba(255, 255, 255, 0.3);
  border-radius: 50%;
  border-top-color: white;
  animation: spin 1s linear infinite;
  margin-bottom: 10px;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.loading-text {
  font-size: 16px;
}

/* 按钮样式 */
.btn {
  padding: 6px 16px;
  border: none;
  border-radius: 3px;
  font-size: 14px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.actions {
  display: flex;
  gap: 10px;
}

.save-btn {
  background-color: #4CAF50;
  color: white;
}

.save-btn:hover {
  background-color: #45a049;
}

.cancel-btn {
  background-color: #444;
  color: white;
}

.cancel-btn:hover {
  background-color: #333;
}

/* Cesium 面板样式 */
.cesium-panel {
  margin-top: 40px;
  position: absolute;
  background-color: rgba(38, 38, 38, 0.9);
  border-radius: 4px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
  color: white;
  z-index: 100;
  width: 280px;
  max-height: calc(100% - 100px);
  overflow-y: auto;
}

.left-panel {
  top: 10px;
  left: 10px;
}

.cesium-panel-header {
  background-color: #444;
  padding: 10px 15px;
  font-weight: bold;
  border-top-left-radius: 4px;
  border-top-right-radius: 4px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.cesium-panel-subheader {
  font-weight: bold;
  font-size: 14px;
  margin: 15px 0 8px;
  color: rgba(255, 255, 255, 0.8);
}

.cesium-panel-content {
  padding: 10px 15px 15px;
}

/* 表单元素样式 */
.cesium-form-group {
  margin-bottom: 15px;
}

.cesium-form-group label {
  display: block;
  font-size: 13px;
  margin-bottom: 4px;
  color: rgba(255, 255, 255, 0.7);
}

.cesium-input {
  width: 100%;
  background-color: rgba(255, 255, 255, 0.05);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 3px;
  padding: 6px 8px;
  font-size: 13px;
}

.cesium-input:focus {
  border-color: #4C93EF;
  outline: none;
}

.cesium-button {
  background-color: #3498db;
  color: white;
  border: none;
  border-radius: 3px;
  padding: 6px 10px;
  font-size: 13px;
  cursor: pointer;
  margin-top: 8px;
  width: 100%;
  transition: background-color 0.2s;
}

.cesium-button:hover {
  background-color: #2980b9;
}

/* 坐标输入组 */
.coord-group {
  margin-bottom: 15px;
}

.coord-inputs {
  display: flex;
  gap: 8px;
  margin-bottom: 5px;
}

.coord-inputs > div {
  flex: 1;
}

.coord-inputs small {
  display: block;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.5);
  margin-top: 2px;
}

/* 功能模块按钮样式 */
.module-buttons {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 10px;
}

.module-button {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background-color: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 4px;
  padding: 10px;
  cursor: pointer;
  transition: all 0.2s;
  color: white;
}

.module-button:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

.module-button.active {
  background-color: rgba(52, 152, 219, 0.3);
  border-color: #3498db;
}

.module-icon {
  font-size: 20px;
  margin-bottom: 5px;
}

.module-label {
  font-size: 12px;
}

/* 模块配置浮动窗口 */
.module-config-panel {
  position: absolute;
  top: 60px;
  right: 10px;
  width: 350px;
  max-height: calc(100% - 70px);
  background-color: rgba(38, 38, 38, 0.95);
  border-radius: 4px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
  color: white;
  z-index: 110;
  display: flex;
  flex-direction: column;
}

.config-panel-header {
  background-color: #444;
  padding: 10px 15px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top-left-radius: 4px;
  border-top-right-radius: 4px;
}

.config-panel-header h3 {
  margin: 0;
  font-size: 16px;
  font-weight: normal;
}

.close-button {
  background: none;
  border: none;
  color: white;
  font-size: 20px;
  cursor: pointer;
  padding: 0;
  line-height: 1;
}

.config-panel-content {
  padding: 15px;
  overflow-y: auto;
  flex: 1;
}

.config-panel-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 10px 15px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

/* Cesium列表样式 */
.cesium-list {
  margin-bottom: 15px;
  max-height: 300px;
  overflow-y: auto;
}

.cesium-list-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  background-color: rgba(255, 255, 255, 0.05);
  margin-bottom: 5px;
  border-radius: 3px;
}

.item-content {
  flex: 1;
}

.item-title {
  font-size: 14px;
  margin-bottom: 3px;
}

.item-subtitle {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
}

.item-actions {
  display: flex;
  gap: 5px;
}

.cesium-action-button {
  background-color: rgba(255, 255, 255, 0.1);
  border: none;
  color: white;
  border-radius: 3px;
  height: 24px;
  width: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
}

.cesium-action-button:hover {
  background-color: rgba(255, 255, 255, 0.2);
}

.cesium-action-button .icon {
  font-size: 12px;
}

/* 空状态 */
.cesium-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 30px 0;
  text-align: center;
  background-color: rgba(0, 0, 0, 0.1);
  border-radius: 4px;
  margin-bottom: 15px;
}

.empty-icon {
  font-size: 32px;
  margin-bottom: 10px;
  opacity: 0.7;
}

.cesium-empty-state p {
  margin: 0 0 15px;
  color: rgba(255, 255, 255, 0.7);
}

/* 标题和页脚 */
.cesium-subheader {
  font-size: 14px;
  font-weight: bold;
  margin-bottom: 10px;
  color: rgba(255, 255, 255, 0.9);
}

.cesium-section-footer {
  margin-top: 10px;
  display: flex;
  justify-content: center;
}

/* 保存取消按钮 */
.save-button {
  background-color: #3498db;
}

.save-button:hover {
  background-color: #2980b9;
}

.cancel-button {
  background-color: rgba(255, 255, 255, 0.1);
}

.cancel-button:hover {
  background-color: rgba(255, 255, 255, 0.15);
}

/* 弹窗样式 */
.cesium-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.cesium-modal-container {
  width: 650px;
  max-width: 90%;
  background-color: rgba(38, 38, 38, 0.95);
  border-radius: 4px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
  display: flex;
  flex-direction: column;
}

.cesium-modal-header {
  background-color: #444;
  padding: 12px 15px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top-left-radius: 4px;
  border-top-right-radius: 4px;
}

.cesium-modal-header h3 {
  margin: 0;
  font-size: 16px;
  font-weight: normal;
}

.cesium-modal-content {
  padding: 15px;
  max-height: calc(100vh - 180px);
  overflow-y: auto;
}

.modal-form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 15px;
}

.form-column {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cesium-select {
  background-color: rgba(255, 255, 255, 0.1);
  color: white;
  appearance: menulist;
}

.cesium-select option {
  background-color: #333;
  color: white;
}

.cesium-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 12px 15px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}
</style> 