<template>
  <div class="map-container">
    <div id="configMapViewer" class="cesium-viewer"></div>
    
    <div v-if="isLocationPicking" class="picking-overlay">
      <div class="picking-message">
        <span class="icon">📍</span>
        点击地图选择位置
        <button @click="cancelLocationPicking" class="cancel-btn">取消</button>
      </div>
    </div>
    
    <div class="map-tools">
      <div class="tool-group">
        <button @click="startLocationPicking" class="tool-btn" title="选择位置">
          <span class="icon">📍</span>
        </button>
        <button @click="resetView" class="tool-btn" title="重置视图">
          <span class="icon">🏠</span>
        </button>
      </div>
      
      <div class="coords-display" v-if="mousePosition">
        经度: {{ mousePosition.longitude.toFixed(6) }}°
        纬度: {{ mousePosition.latitude.toFixed(6) }}°
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, defineExpose, defineEmits } from 'vue';
import * as Cesium from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';

// 定义事件
const emit = defineEmits<{
  (event: 'location-selected', location: {longitude: number, latitude: number, height: number}): void;
}>();

// 状态变量
const viewer = ref<Cesium.Viewer | null>(null);
const isLocationPicking = ref(false);
const mousePosition = ref<{longitude: number, latitude: number} | null>(null);

// 鼠标事件处理程序
let locationPickHandler: Cesium.ScreenSpaceEventHandler | null = null;
let mouseMoveHandler: Cesium.ScreenSpaceEventHandler | null = null;

// 初始化Cesium地图
const initializeMap = () => {
  try {
    // 初始化Cesium viewer - 不设置地形，先让基础地图渲染
    viewer.value = new Cesium.Viewer('configMapViewer', {
      animation: false,
      timeline: false,
      geocoder: true,
      homeButton: true,
      navigationHelpButton: false,
      baseLayerPicker: true,
      scene3DOnly: false,
      infoBox: false,
      vrButton: false,
      fullscreenButton: true,
      shadows: true
    });

    // 隐藏版权信息
    (viewer.value as any)._cesiumWidget._creditContainer.style.display = "none";

    // 启用光照
    viewer.value.scene.globe.enableLighting = true;

    // 添加OSM建筑（可选）
    addOsmBuildings();

    // 设置初始视图
    setDefaultView();

    // 设置鼠标移动处理程序
    setupMouseMoveHandler();
  } catch (error) {
    // 创建地图时出错
    alert('初始化地图时出错，请检查控制台获取详细信息');
  }
};

// 添加OSM建筑
const addOsmBuildings = async () => {
  if (!viewer.value) return;
  
  try {
    // 尝试使用OSM建筑API
    if (typeof Cesium.createOsmBuildingsAsync === 'function') {
      const osmBuildingsTileset = await Cesium.createOsmBuildingsAsync();
      viewer.value.scene.primitives.add(osmBuildingsTileset);
    } 
    // API不存在时，静默处理 - 不打印警告
  } catch (error) {
    // 出错时静默处理 - 不打印警告
  }
};

// 设置默认视图
const setDefaultView = () => {
  if (!viewer.value) return;
  
  // 默认视图 - 中国中部
  viewer.value.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(116.4, 39.9, 1000000),
    orientation: {
      heading: 0,
      pitch: -Cesium.Math.PI_OVER_FOUR,
      roll: 0
    }
  });
};

// 重置视图
const resetView = () => {
  setDefaultView();
};

// 开始位置选择模式
const startLocationPicking = () => {
  isLocationPicking.value = true;
  setupLocationPickHandler();
};

// 取消位置选择
const cancelLocationPicking = () => {
  isLocationPicking.value = false;
  removeLocationPickHandler();
};

// 设置位置选择处理程序
const setupLocationPickHandler = () => {
  if (!viewer.value) return;
  
  // 移除之前的处理程序
  removeLocationPickHandler();
  
  // 创建新的点击事件处理程序
  locationPickHandler = new Cesium.ScreenSpaceEventHandler(viewer.value.canvas);
  
  // 监听左键点击
  locationPickHandler.setInputAction((event: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
    if (!viewer.value) return;
    
    // 尝试获取地球表面的坐标点
    let position = null;
    
    // 方法1: 试图使用 pickPosition (可能返回undefined)
    const cartesian = viewer.value.scene.pickPosition(event.position);
    if (cartesian) {
      position = cartesian;
    } 
    // 方法2: 如果方法1失败，尝试使用射线法
    else {
      const ray = viewer.value.camera.getPickRay(event.position);
      if (ray) {
        const globeCartesian = viewer.value.scene.globe.pick(ray, viewer.value.scene);
        if (globeCartesian) {
          position = globeCartesian;
        }
      }
    }
    
    // 如果成功获取到坐标
    if (position) {
      // 将笛卡尔坐标转换为经纬度
      const cartographic = Cesium.Cartographic.fromCartesian(position);
      const longitude = Cesium.Math.toDegrees(cartographic.longitude);
      const latitude = Cesium.Math.toDegrees(cartographic.latitude);
      const height = cartographic.height;
      
      // 触发事件
      emit('location-selected', { longitude, latitude, height });
      
      // 在地图上添加标记
      addLocationMarker(longitude, latitude, height);
      
      // 退出选择模式
      isLocationPicking.value = false;
      removeLocationPickHandler();
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
};

// 设置鼠标移动处理程序，显示当前坐标
const setupMouseMoveHandler = () => {
  if (!viewer.value) return;
  
  mouseMoveHandler = new Cesium.ScreenSpaceEventHandler(viewer.value.canvas);
  
  mouseMoveHandler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.MotionEvent) => {
    if (!viewer.value) return;
    
    // 获取鼠标下方的地球表面坐标
    const ray = viewer.value.camera.getPickRay(movement.endPosition);
    if (ray) {
      const cartesian = viewer.value.scene.globe.pick(ray, viewer.value.scene);
      if (cartesian) {
        const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
        const longitude = Cesium.Math.toDegrees(cartographic.longitude);
        const latitude = Cesium.Math.toDegrees(cartographic.latitude);
        
        mousePosition.value = { longitude, latitude };
      } else {
        mousePosition.value = null;
      }
    }
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);
};

// 添加位置标记
const addLocationMarker = (longitude: number, latitude: number, height: number) => {
  if (!viewer.value) return;
  
  // 清除之前的标记
  viewer.value.entities.removeAll();
  
  // 添加新标记
  viewer.value.entities.add({
    position: Cesium.Cartesian3.fromDegrees(longitude, latitude, height),
    point: {
      pixelSize: 12,
      color: Cesium.Color.RED,
      outlineColor: Cesium.Color.WHITE,
      outlineWidth: 2,
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
    },
    label: {
      text: '所选位置',
      font: '14px sans-serif',
      fillColor: Cesium.Color.WHITE,
      style: Cesium.LabelStyle.FILL_AND_OUTLINE,
      outlineWidth: 2,
      verticalOrigin: Cesium.VerticalOrigin.TOP,
      pixelOffset: new Cesium.Cartesian2(0, 10),
      showBackground: true,
      backgroundColor: new Cesium.Color(0.1, 0.1, 0.1, 0.7)
    }
  });
};

// 移除位置选择处理程序
const removeLocationPickHandler = () => {
  if (locationPickHandler) {
    locationPickHandler.destroy();
    locationPickHandler = null;
  }
};

// 组件挂载时
onMounted(() => {
  initializeMap();
});

// 组件卸载前
onUnmounted(() => {
  if (locationPickHandler) {
    locationPickHandler.destroy();
  }
  
  if (mouseMoveHandler) {
    mouseMoveHandler.destroy();
  }
  
  if (viewer.value) {
    viewer.value.destroy();
    viewer.value = null;
  }
});

// 对外暴露的方法
defineExpose({
  viewer,
  startLocationPicking,
  cancelLocationPicking
});
</script>

<style scoped>
.map-container {
  position: relative;
  width: 100%;
  height: 100%;
}

.cesium-viewer {
  width: 100%;
  height: 100%;
}

.picking-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10;
  pointer-events: none;
}

.picking-message {
  background-color: rgba(255, 255, 255, 0.9);
  padding: 12px 20px;
  border-radius: 4px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
  display: flex;
  align-items: center;
  gap: 10px;
  pointer-events: auto;
}

.icon {
  font-size: 16px;
}

.cancel-btn {
  margin-left: 10px;
  padding: 4px 10px;
  border: none;
  border-radius: 4px;
  background-color: #f44336;
  color: white;
  cursor: pointer;
}

.map-tools {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 20;
}

.tool-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-bottom: 10px;
}

.tool-btn {
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 4px;
  background-color: white;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.2s;
}

.tool-btn:hover {
  background-color: #f5f5f5;
}

.coords-display {
  background-color: rgba(0, 0, 0, 0.7);
  color: white;
  padding: 6px 10px;
  border-radius: 4px;
  font-size: 12px;
  margin-top: 5px;
  white-space: nowrap;
}
</style> 