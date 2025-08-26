<template>
  <div id="cesiumContainer" class="fullSize"></div>
  <div id="loadingOverlay" v-if="loading">
    <h1>Loading...</h1>
  </div>

  <!-- 项目选择器 -->
  <ProjectSelector @change="switchProject" />

  <!-- 摄像头图层 -->
  <CameraLayer :viewer="viewer" :data="currentConfig?.features.cameras?.data"
    :enabled="currentConfig?.features.cameras?.enabled || false" @cameraClick="handleCameraClick" />

  <!-- 轨迹图层 -->
  <TrackLayer :viewer="viewer" :data="currentConfig?.features.tracks?.data"
    :enabled="currentConfig?.features.tracks?.enabled || false" @trackClick="handleTrackPointClick"
    @trackEntityClick="handleTrackEntityClick" />

  <!-- 3D模型图层 -->
  <ModelLayer :viewer="viewer" :modelData="currentConfig?.features.models?.data"
    :enabled="currentConfig?.features.models?.enabled || false" @zoomToModel="handleZoomToModel"
    @modelHeightChange="handleModelHeightChange" @modelVisibilityChange="handleModelVisibilityChange" />

  <!-- 图层控制面板 -->
  <LayerControl :viewer="viewer" :config="currentConfig" @toggle-layer="handleToggleLayer"
    @zoom-to-layer="handleZoomToLayer" @show-info="handleShowLayerInfo" @play-track="handlePlayTrack" />

  <!-- 图层信息面板 -->
  <LayerInfoPanel :layer-type="activeInfoPanel.type" :data="activeInfoPanel.data" :visible="activeInfoPanel.visible"
    :viewer="viewer" :modelInfo="currentConfig?.features.models" @close="closeInfoPanel" @locate="handleLocateFeature"
    @locateTrack="handleLocateTrack" @locateModel="handleLocateModel" @viewCamera="handleViewCamera"
    @playTrack="handlePlayTrack" @toggleModelHeight="handleZoomToModel" />

  <!-- 区域图层 -->
  <AreaLayer v-if="currentConfig?.features.areas?.enabled" :viewer="viewer"
    :data="currentConfig?.features.areas?.data" />
</template>

<script setup lang="ts">
import * as Cesium from 'cesium';
import { onMounted, onBeforeUnmount, ref, watch } from 'vue';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import { configService } from '/@/services/configService';
import { MapConfig } from '/@/types/mapConfig';

// 导入组件
import ProjectSelector from './component/ProjectSelector.vue';
import CameraLayer from './component/CameraLayer.vue';
import TrackLayer from './component/TrackLayer.vue';
import ModelLayer from './component/ModelLayer.vue';
import LayerControl from './component/LayerControl.vue';
import LayerInfoPanel from './component/LayerInfoPanel.vue';
import AreaLayer from './component/AreaLayer.vue';

// 状态变量
const loading = ref(true);
const viewer = ref<Cesium.Viewer | null>(null);
const currentConfig = ref<MapConfig | null>(null);

// 信息面板状态
const activeInfoPanel = ref({
  type: '',
  data: null as any[] | null,
  visible: false
});

// 初始化Cesium地图
const initializeMap = async () => {
  // 初始化Cesium viewer
  Cesium.Ion.defaultAccessToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiI5YmU3MThmZi02Y2FhLTQyYTAtOTQ0Zi01NzA4N2U4YzQ1ZGMiLCJpZCI6NDYwNzYsImlhdCI6MTYxNTgyNzA4Nn0.xEuHEPrEGJnmFCIgk4k5KAZz99ogOWOt4hVJ7dAj1cI';
  viewer.value = new Cesium.Viewer('cesiumContainer', {
    animation: true,
    timeline: true,
    geocoder: true,
    homeButton: true,
    navigationHelpButton: false,
    baseLayerPicker: true,
    scene3DOnly: false,
    infoBox: true,
    vrButton: false,
    fullscreenButton: true,
    shadows: true,
  });

  // 隐藏版权信息
  (viewer.value as any)._cesiumWidget._creditContainer.style.display = "none";

  // 启用照明
  viewer.value.scene.globe.enableLighting = true;

  // 等待一小段时间确保viewer初始化完成
  await new Promise(resolve => setTimeout(resolve, 100));

  // 在viewer创建完成后设置terrain
  viewer.value.terrainProvider = await Cesium.createWorldTerrainAsync();


  // 移除InfoBox iframe的沙箱模式以允许视频播放
  const frame = viewer.value.infoBox.frame;
  frame.removeAttribute("sandbox");
  frame.src = "about:blank";

  // 加载OSM建筑
  const osmBuildingsTileset = await Cesium.createOsmBuildingsAsync();
  viewer.value.scene.primitives.add(osmBuildingsTileset);
};

// 切换项目
const switchProject = async (projectId: string) => {
  if (!viewer.value) return;

  loading.value = true;

  try {
    // 确保先完全清理旧资源
    await clearCurrentProjectContent();

    // 延迟一小段时间确保清理操作完成
    await new Promise(resolve => setTimeout(resolve, 100));

    // 获取项目配置
    const config = await configService.getConfig(projectId);

    // 检查配置是否有效
    if (!config) {
      loading.value = false;
      return;
    }

    currentConfig.value = config;

    // 设置初始视角
    if (config.mapOptions?.center) {
      const { longitude, latitude, height } = config.mapOptions.center;
      try {
        await viewer.value.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(longitude, latitude, height),
          orientation: {
            heading: Cesium.Math.toRadians(0),
            pitch: Cesium.Math.toRadians(-90),
            roll: 0
          },
          complete: () => {
            // 视角调整完成后的回调
            loading.value = false;
          },
          cancel: () => {
            // 视角调整被取消时的回调
            loading.value = false;
          }
        });
      } catch (err) {
        loading.value = false;
      }
    } else {
      loading.value = false;
    }
  } catch (error) {
    loading.value = false;
  }
};

// 清除当前项目内容
const clearCurrentProjectContent = async () => {
  if (!viewer.value) return;

  // 关闭信息面板
  activeInfoPanel.value.visible = false;

  // 重置时钟
  viewer.value.clock.shouldAnimate = false;
  viewer.value.clock.currentTime = Cesium.JulianDate.fromDate(new Date());

  // 等待一小段时间确保UI更新
  await new Promise(resolve => setTimeout(resolve, 50));

  // 清除所有实体
  viewer.value.entities.removeAll();

  // 清除所有数据源 - 使用异步循环确保每个数据源都被正确移除
  while (viewer.value.dataSources.length > 0) {
    await viewer.value.dataSources.remove(viewer.value.dataSources.get(0), true);
  }

  // 清除模型等primitives（保留OSM建筑等基础primitives）
  const primitives = viewer.value.scene.primitives;
  // 记录原始OSM建筑tileset
  const osmBuildingIndex = findOsmBuildingIndex(primitives);

  // 移除非OSM建筑的tileset
  for (let i = primitives.length - 1; i >= 0; i--) {
    if (i !== osmBuildingIndex && primitives.get(i) instanceof Cesium.Cesium3DTileset) {
      primitives.remove(primitives.get(i));
    }
  }

  // 最后再等待一小段时间确保所有清理操作完成
  return new Promise<void>(resolve => setTimeout(resolve, 50));
};

// 在清除当前项目内容函数外部添加一个辅助函数
const findOsmBuildingIndex = (primitiveCollection: Cesium.PrimitiveCollection): number => {
  // 查找OSM建筑的索引
  for (let i = 0; i < primitiveCollection.length; i++) {
    const primitive = primitiveCollection.get(i);
    // OSM建筑通常是加载时就添加的第一个tileset
    if (primitive instanceof Cesium.Cesium3DTileset) {
      return i; // 返回第一个找到的tileset的索引
    }
  }
  return -1; // 如果没找到，返回-1
};

// 处理模型相关事件
const handleModelHeightChange = (modelId: string, height: number) => {
  // 可以在这里处理高度变化的全局影响，如需要
};

const handleModelVisibilityChange = (modelId: string, visible: boolean) => {
  // 处理模型可见性变化
};

// 更新处理模型高度调整方法
const handleZoomToModel = (modelId?: string) => {
  if (modelId) {
    // 如果指定了模型ID，则只定位到特定模型
    handleLocateModel(modelId);
  } else {
    // 如果没有指定模型ID，使用通用的图层定位方法
    handleZoomToLayer('models');
  }
};

// 处理摄像头点击
const handleCameraClick = (camera: any, position: Cesium.Cartesian3) => {
  if (!viewer.value) return;

  // 创建HTML信息内容
  const html = createCameraInfoHTML(camera);

  // 移除先前的信息框实体
  viewer.value.entities.values.forEach(entity => {
    if (entity.name && entity.name.includes('摄像头') && entity.description) {
      viewer.value!.entities.remove(entity);
    }
  });

  // 创建包含信息弹窗的实体
  const infoEntity = viewer.value.entities.add({
    position: position,
    name: camera.Name || `摄像头 ${camera.Id}`,
    description: new Cesium.ConstantProperty(html)
  });

  // 打开信息框
  viewer.value.selectedEntity = infoEntity;
};

// 创建HTML模板函数用于显示摄像头信息（使用Cesium原生信息框）
const createCameraInfoHTML = (camera: any) => {
  let html = `
      <table class="cesium-infoBox-defaultTable">
        <tbody>
          <tr><th>ID</th><td>${camera.Id || '未知'}</td></tr>
          <tr><th>设备编号</th><td>${camera.DeviceFacId || '未知'}</td></tr>
          <tr><th>项目编号</th><td>${camera.ProjectCode || '未知'}</td></tr>
          <tr><th>工厂编号</th><td>${camera.FactoryCode || '未知'}</td></tr>
          <tr><th>摄像头类型</th><td>${camera.CameraType || '未知'}</td></tr>
          <tr><th>设备SN</th><td>${camera.DeviceSn || '未知'}</td></tr>
          <tr><th>通道</th><td>${camera.Channel || '未知'}</td></tr>
          <tr><th>备注</th><td>${camera.Memo || '无'}</td></tr>
        </tbody>
      </table>
      <div style="margin-top: 10px;">
        <div style="margin-bottom: 5px; font-weight: bold;">放大播放：${camera.Name || '摄像头'}</div>
        <iframe height="220px" width="100%" name="iframe" scrolling="no" class="cesium-video-frame"
          src="${camera.Url}" frameborder="0" allowfullscreen></iframe>
        <div style="margin-top: 5px; text-align: center;">
          <a href="${camera.Url}" target="_blank" style="color: white; text-decoration: underline;">在新窗口打开</a>
        </div>
      </div>  `;
  return html;
};

// 处理轨迹相关事件
const handlePlayTrack = (deviceId: string) => {
  // 使用轨迹图层组件处理
};

// 处理轨迹点击事件
const handleTrackPointClick = (trackPoint: any, position: Cesium.Cartesian3) => {
  if (!viewer.value) return;

  // 可以根据需要处理轨迹点击事件
  // 这里可以为空，因为我们可能只需要确保事件被正确处理
};

// 处理无人机点击事件
const handleTrackEntityClick = (trackData: any, deviceId: string, position: Cesium.Cartesian3) => {
  if (!viewer.value) return;

  // 创建HTML信息内容
  const html = createTrackEntityInfoHTML(trackData, deviceId);

  // 移除先前的无人机信息框实体
  viewer.value.entities.values.forEach(entity => {
    if (entity.name && entity.name.includes('无人机') && entity.description) {
      viewer.value!.entities.remove(entity);
    }
  });

  // 创建包含信息弹窗的实体
  const infoEntity = viewer.value.entities.add({
    position: position,
    name: `无人机 ${deviceId}`,
    description: new Cesium.ConstantProperty(html)
  });

  // 打开信息框
  viewer.value.selectedEntity = infoEntity;
};

// 创建无人机信息HTML
const createTrackEntityInfoHTML = (trackData: any, deviceId: string) => {
  return `
    <table class="cesium-infoBox-defaultTable">
      <tbody>
        <tr><th>设备ID</th><td>${deviceId || '未知'}</td></tr>
        <tr><th>设备类型</th><td>${trackData.DeviceType || '无人机'}</td></tr>
        <tr><th>记录时间</th><td>${trackData.MarkTime || '未知'}</td></tr>
        <tr><th>高度</th><td>${trackData.Height || trackData.geometry?.coordinates?.[2] || '0'} 米</td></tr>
        <tr><th>经度</th><td>${trackData.geometry?.coordinates?.[0] || '未知'}</td></tr>
        <tr><th>纬度</th><td>${trackData.geometry?.coordinates?.[1] || '未知'}</td></tr>
      </tbody>
    </table>
  `;
};

// 处理区域相关事件
const handleAreaClick = (area: any) => {
  // 区域点击事件处理
};

// 图层控制相关方法
const handleToggleLayer = (layerType: string, enabled: boolean) => {
  if (!currentConfig.value) return;

  // 更新配置
  if (currentConfig.value.features[layerType]) {
    currentConfig.value.features[layerType].enabled = enabled;
  }
};

const handleZoomToLayer = (layerType: string) => {
  if (!viewer.value || !currentConfig.value) return;

  switch (layerType) {
    case 'cameras':
      zoomToCameras();
      break;
    case 'tracks':
      zoomToTracks();
      break;
    case 'models':
      zoomToModels();
      break;
    case 'areas':
      zoomToAreas();
      break;
  }
};

// 添加新函数 - 缩放到所有模型
const zoomToModels = () => {
  if (!viewer.value || !currentConfig.value?.features.models?.data) return;

  // 创建模型的位置集合
  const positions = currentConfig.value.features.models.data
    .filter(model => model.position)
    .map(model => {
      return Cesium.Cartesian3.fromDegrees(
        model.position.longitude,
        model.position.latitude,
        model.position.height || 0
      );
    });

  if (positions.length > 0) {
    zoomToPositions(positions);
  }
};

const handleShowLayerInfo = (layerType: string) => {
  if (!currentConfig.value) return;

  // 设置信息面板数据
  activeInfoPanel.value = {
    type: layerType,
    data: currentConfig.value.features[layerType]?.data || null,
    visible: true
  };
};

const closeInfoPanel = () => {
  activeInfoPanel.value.visible = false;
};

// 定位方法
const zoomToCameras = () => {
  if (!viewer.value || !currentConfig.value?.features.cameras?.data) return;

  // 创建点位的位置集合
  const positions = currentConfig.value.features.cameras.data.map(camera => {
    if (camera.geometry && Array.isArray(camera.geometry.coordinates) && camera.geometry.coordinates.length >= 2) {
      return Cesium.Cartesian3.fromDegrees(
        camera.geometry.coordinates[0],
        camera.geometry.coordinates[1],
        camera.geometry.coordinates[2] || 0
      );
    }
    return null;
  }).filter(Boolean) as Cesium.Cartesian3[];

  if (positions.length > 0) {
    zoomToPositions(positions);
  }
};

const zoomToTracks = () => {
  if (!viewer.value || !currentConfig.value?.features.tracks?.data) return;

  // 创建轨迹点的位置集合
  const positions = currentConfig.value.features.tracks.data.map(point => {
    if (point.geometry && Array.isArray(point.geometry.coordinates) && point.geometry.coordinates.length >= 2) {
      return Cesium.Cartesian3.fromDegrees(
        point.geometry.coordinates[0],
        point.geometry.coordinates[1],
        point.geometry.coordinates[2] || 0
      );
    }
    return null;
  }).filter(Boolean) as Cesium.Cartesian3[];

  if (positions.length > 0) {
    zoomToPositions(positions);
  }
};

const zoomToAreas = () => {
  if (!viewer.value || !currentConfig.value?.features.areas?.data) return;

  // 对于区域，需要从多边形坐标中提取所有点
  const positions: Cesium.Cartesian3[] = [];

  currentConfig.value.features.areas.data.forEach(area => {
    if (area.geometry && area.geometry.type === 'Polygon' && Array.isArray(area.geometry.coordinates)) {
      // 多边形的第一个环是外环
      const outerRing = area.geometry.coordinates[0];
      if (Array.isArray(outerRing)) {
        outerRing.forEach(coord => {
          if (Array.isArray(coord) && coord.length >= 2) {
            positions.push(Cesium.Cartesian3.fromDegrees(coord[0], coord[1], coord[2] || 0));
          }
        });
      }
    }
  });

  if (positions.length > 0) {
    zoomToPositions(positions);
  }
};

const zoomToPositions = (positions: Cesium.Cartesian3[]) => {
  if (!viewer.value || positions.length === 0) return;

  // 计算包围盒
  const boundingSphere = Cesium.BoundingSphere.fromPoints(positions);

  // 缩放到包围盒
  viewer.value.camera.flyToBoundingSphere(boundingSphere, {
    duration: 1.5,
    offset: new Cesium.HeadingPitchRange(0, -0.5, boundingSphere.radius * 2)
  });
};

// 特性定位方法
const handleLocateFeature = (feature: any) => {
  if (!viewer.value || !feature || !feature.geometry) return;

  const coordinates = feature.geometry.coordinates;
  if (Array.isArray(coordinates) && coordinates.length >= 2) {
    viewer.value.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(
        coordinates[0],
        coordinates[1],
        coordinates[2] || 0 + 500  // 添加一些高度以便更好地查看
      ),
      orientation: {
        heading: Cesium.Math.toRadians(0),
        pitch: Cesium.Math.toRadians(-45),
        roll: 0
      }
    });
  }
};

const handleLocateTrack = (deviceId: string) => {
  if (!viewer.value || !currentConfig.value?.features.tracks?.data) return;

  // 查找设备的所有轨迹点
  const trackPoints = currentConfig.value.features.tracks.data.filter(
    point => point.DeviceId === deviceId
  );

  if (trackPoints.length > 0) {
    // 创建轨迹点的位置集合
    const positions = trackPoints.map(point => {
      if (point.geometry && Array.isArray(point.geometry.coordinates) && point.geometry.coordinates.length >= 2) {
        return Cesium.Cartesian3.fromDegrees(
          point.geometry.coordinates[0],
          point.geometry.coordinates[1],
          point.geometry.coordinates[2] || 0
        );
      }
      return null;
    }).filter(Boolean) as Cesium.Cartesian3[];

    if (positions.length > 0) {
      zoomToPositions(positions);
    }
  }
};

const handleLocateModel = (modelId?: string) => {
  if (!viewer.value || !currentConfig.value?.features.models?.data) return;

  if (modelId) {
    // 查找指定ID的模型
    const model = currentConfig.value.features.models.data.find(m => m.id === modelId);
    if (model && model.position) {
      // 飞到模型位置
      viewer.value.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(
          model.position.longitude,
          model.position.latitude,
          (model.position.height || 0) + 500 // 添加高度以便更好地查看
        ),
        orientation: {
          heading: Cesium.Math.toRadians(0),
          pitch: Cesium.Math.toRadians(-30),
          roll: 0
        },
        duration: 1.5
      });
    }
  } else {
    // 如果没有指定模型ID，使用通用的图层定位方法
    handleZoomToLayer('models');
  }
};

// 其他操作
const handleViewCamera = (camera: any) => {
  if (camera && camera.Url) {
    window.open(camera.Url, '_blank');
  }
};

// 组件挂载
onMounted(async () => {
  // 初始化地图
  await initializeMap();

  // 注意：不需要在这里默认加载项目，ProjectSelector组件会处理初始项目的选择和加载

  // 添加到全局，用于信息框中的按钮调用
  (window as any).trackActions = {
    playTrack: handlePlayTrack,
    locateTrack: handleLocateTrack
  };
});

// 组件销毁前清理
onBeforeUnmount(() => {
  if (viewer.value) {
    viewer.value.destroy();
    viewer.value = null;
  }
}); 
</script>

<style scoped>
#cesiumContainer {
  position: absolute;
  width: 100%;
  height: 100%;
  left: 0;
  top: 0;
}

#loadingOverlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.7);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 9999;
  color: white;
  font-family: sans-serif;
}

#toolbar {
  background: rgba(42, 42, 42, 0.8);
  padding: 8px;
  border-radius: 4px;
  position: absolute;
  top: 60px;
  left: 10px;
  z-index: 999 !important;
  color: white;
  width: 180px;
}

#toolbar input {
  vertical-align: middle;
  padding-top: 2px;
  padding-bottom: 2px;
  width: 100%;
  margin-top: 4px;
}

.height-control {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.toolbar-title {
  font-weight: bold;
  margin-bottom: 8px;
  font-size: 14px;
  text-align: center;
}

/* 视频框和信息框样式 */
:deep(.cesium-video-frame) {
  max-width: 100%;
  margin: 0 auto;
  display: block;
  border: none;
  background-color: #000;
}

:deep(.cesium-infoBox-description) {
  overflow: auto !important;
  max-height: 450px !important;
  white-space: normal !important;
}

:deep(.cesium-infoBox) {
  max-width: 400px !important;
  max-height: 600px !important;
  overflow: hidden;
}

:deep(.cesium-infoBox-bodyless .cesium-infoBox-description) {
  display: block;
}

:deep(.cesium-infoBox-description iframe) {
  width: 100% !important;
  border: none !important;
}
</style>