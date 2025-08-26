<template>
  <div class="coordinate-picker">
    <div class="picker-overlay">
      <div class="picker-container">
        <div class="picker-header">
          <h3>选择位置坐标</h3>
          <div class="picker-instruction">
            <div class="instruction-icon">📍</div>
            <div class="instruction-text">
              <p>点击地图上的任意位置设置坐标点</p>
              <p class="instruction-hint">选择完成后将自动返回</p>
            </div>
          </div>
        </div>
        
        <div class="picker-actions">
          <button @click="cancelPicking" class="cancel-btn">取消选择</button>
        </div>
        
        <div v-if="coordinates.length > 0" class="coordinates-list">
          <h4>已选择的坐标点</h4>
          <div v-for="(coord, index) in coordinates" :key="index" class="coord-item">
            <div class="coord-details">
              <div class="coord-label">点 {{ index + 1 }}</div>
              <div class="coord-values">
                <span>经度: {{ coord.longitude.toFixed(6) }}°</span>
                <span>纬度: {{ coord.latitude.toFixed(6) }}°</span>
                <span>高度: {{ coord.height.toFixed(2) }}米</span>
              </div>
            </div>
            <div class="coord-actions">
              <button @click="locateCoordinate(coord)" class="locate-btn" title="定位到此点">
                <span class="icon">🔍</span>
              </button>
              <button @click="removeCoordinate(index)" class="remove-btn" title="删除此点">
                <span class="icon">✖</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, defineProps, defineEmits, watch, onMounted, onUnmounted } from 'vue';
import * as Cesium from 'cesium';

interface Coordinate {
  longitude: number;
  latitude: number;
  height: number;
}

const props = defineProps<{
  viewer: Cesium.Viewer | null;
  multiplePoints?: boolean;
}>();

const emit = defineEmits([
  'update:coordinates',
  'pick-complete',
  'pick-started'
]);

// 开始选点状态
const isPicking = ref(true);  // 默认进入组件时就是选点状态
const coordinates = ref<Coordinate[]>([]);

// 鼠标事件处理程序
let clickHandler: Cesium.ScreenSpaceEventHandler | null = null;

// 设置点击事件处理
const setupClickHandler = () => {
  if (!props.viewer) return;
  
  // 移除之前的处理程序
  removeClickHandler();
  
  // 创建新的点击事件处理程序
  clickHandler = new Cesium.ScreenSpaceEventHandler(props.viewer.canvas);
  
  // 监听左键点击
  clickHandler.setInputAction((event: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
    if (!props.viewer) return;
    
    // 从鼠标点击位置获取地球表面的坐标
    const cartesian = props.viewer.scene.pickPosition(event.position);
    
    // 如果没有找到坐标（点击到了天空），尝试另一种方法
    if (!cartesian) {
      const ray = props.viewer.camera.getPickRay(event.position);
      if (ray) {
        const cartesian = props.viewer.scene.globe.pick(ray, props.viewer.scene);
        if (cartesian) {
          addCoordinate(cartesian);
        }
      }
      return;
    }
    
    addCoordinate(cartesian);
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
};

// 取消选点
const cancelPicking = () => {
  // 移除点击处理程序
  removeClickHandler();
  
  // 发送完成事件
  emit('pick-complete', coordinates.value);
};

// 添加坐标
const addCoordinate = (cartesian: Cesium.Cartesian3) => {
  if (!props.viewer) return;
  
  // 将笛卡尔坐标转换为经纬度
  const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
  const longitude = Cesium.Math.toDegrees(cartographic.longitude);
  const latitude = Cesium.Math.toDegrees(cartographic.latitude);
  const height = cartographic.height;
  
  // 如果是单点模式，则清除之前的点
  if (!props.multiplePoints) {
    coordinates.value = [];
  }
  
  // 添加新的坐标
  coordinates.value.push({ longitude, latitude, height });
  
  // 在地图上添加标记
  addMarker({ longitude, latitude, height });
  
  // 触发更新事件
  emit('update:coordinates', coordinates.value);
  
  // 如果是单点模式，选择完成后自动退出选点模式
  if (!props.multiplePoints) {
    isPicking.value = false;
    removeClickHandler();
    emit('pick-complete', coordinates.value);
  }
};

// 在地图上添加标记
const addMarker = (coordinate: Coordinate) => {
  if (!props.viewer) return;
  
  // 创建一个实体作为标记
  props.viewer.entities.add({
    position: Cesium.Cartesian3.fromDegrees(
      coordinate.longitude,
      coordinate.latitude,
      coordinate.height
    ),
    point: {
      pixelSize: 10,
      color: Cesium.Color.RED,
      outlineColor: Cesium.Color.WHITE,
      outlineWidth: 2,
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
    },
    label: {
      text: `经度: ${coordinate.longitude.toFixed(6)}\n纬度: ${coordinate.latitude.toFixed(6)}`,
      font: '12px sans-serif',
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

// 移除点击事件处理程序
const removeClickHandler = () => {
  if (clickHandler) {
    clickHandler.destroy();
    clickHandler = null;
  }
};

// 定位到特定坐标
const locateCoordinate = (coordinate: Coordinate) => {
  if (!props.viewer) return;
  
  props.viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(
      coordinate.longitude,
      coordinate.latitude,
      coordinate.height + 500
    ),
    orientation: {
      heading: 0,
      pitch: -Cesium.Math.PI_OVER_FOUR,
      roll: 0
    }
  });
};

// 移除坐标
const removeCoordinate = (index: number) => {
  // 移除指定索引的坐标
  coordinates.value.splice(index, 1);
  
  // 触发更新事件
  emit('update:coordinates', coordinates.value);
};

// 监听props变化
watch(
  () => props.viewer,
  (newValue) => {
    if (newValue && isPicking.value) {
      setupClickHandler();
    } else {
      removeClickHandler();
    }
  }
);

// 组件挂载时
onMounted(() => {
  if (props.viewer) {
    // 自动开始选点模式
    setupClickHandler();
    emit('pick-started');
  }
});

// 组件卸载前
onUnmounted(() => {
  removeClickHandler();
});
</script>

<style scoped>
.coordinate-picker {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 1000;
  pointer-events: none;
}

.picker-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding-top: 20px;
}

.picker-container {
  background-color: rgba(38, 38, 38, 0.9);
  border-radius: 8px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
  width: 400px;
  padding: 15px;
  color: white;
  pointer-events: auto;
}

.picker-header {
  margin-bottom: 15px;
}

.picker-header h3 {
  margin: 0 0 15px 0;
  font-size: 18px;
  text-align: center;
  color: #fff;
}

.picker-instruction {
  display: flex;
  align-items: center;
  background-color: rgba(52, 152, 219, 0.2);
  border: 1px solid rgba(52, 152, 219, 0.5);
  border-radius: 6px;
  padding: 12px;
  margin-bottom: 15px;
}

.instruction-icon {
  font-size: 24px;
  margin-right: 12px;
  color: #3498db;
}

.instruction-text p {
  margin: 0;
  font-size: 14px;
}

.instruction-hint {
  color: rgba(255, 255, 255, 0.7);
  font-size: 12px !important;
  margin-top: 4px !important;
}

.picker-actions {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 15px;
}

.cancel-btn {
  background-color: #e74c3c;
  color: white;
  border: none;
  border-radius: 4px;
  padding: 8px 16px;
  font-size: 14px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.cancel-btn:hover {
  background-color: #c0392b;
}

.coordinates-list {
  margin-top: 15px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  padding-top: 15px;
}

.coordinates-list h4 {
  margin: 0 0 10px 0;
  font-size: 15px;
  color: rgba(255, 255, 255, 0.9);
}

.coord-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background-color: rgba(255, 255, 255, 0.05);
  border-radius: 4px;
  padding: 10px;
  margin-bottom: 10px;
}

.coord-details {
  flex: 1;
}

.coord-label {
  font-weight: bold;
  margin-bottom: 5px;
  color: rgba(255, 255, 255, 0.9);
}

.coord-values {
  display: flex;
  flex-direction: column;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
}

.coord-actions {
  display: flex;
  gap: 8px;
}

.locate-btn,
.remove-btn {
  background-color: transparent;
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: white;
  width: 28px;
  height: 28px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.2s;
}

.locate-btn:hover {
  background-color: rgba(52, 152, 219, 0.5);
}

.remove-btn:hover {
  background-color: rgba(231, 76, 60, 0.5);
}

.icon {
  font-size: 14px;
}
</style> 