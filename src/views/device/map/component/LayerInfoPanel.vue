<template>
  <div class="layer-info-panel" v-if="visible">
    <div class="panel-header">
      <h3>{{ title }}</h3>
      <button class="close-button" @click="close">×</button>
    </div>
    
    <div class="panel-body">
      <!-- 摄像头信息 -->
      <div v-if="layerType === 'cameras'" class="cameras-info">
        <div class="info-summary">
          <p>共 {{ data?.length || 0 }} 个摄像头</p>
        </div>
        
        <div class="camera-list" v-if="data && data.length > 0">
          <div v-for="camera in data" :key="camera.Id" class="camera-item">
            <div class="camera-header" @click="toggleCameraDetails(camera.Id)">
              <span class="camera-name">{{ camera.Name || `摄像头 ${camera.Id}` }}</span>
              <span class="toggle-icon">{{ expandedItems.includes(camera.Id) ? '▼' : '▶' }}</span>
            </div>
            
            <div class="camera-details" v-if="expandedItems.includes(camera.Id)">
              <div class="detail-item">
                <span class="detail-label">ID:</span>
                <span class="detail-value">{{ camera.Id }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">设备编号:</span>
                <span class="detail-value">{{ camera.DeviceFacId || '-' }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">项目编号:</span>
                <span class="detail-value">{{ camera.ProjectCode || '-' }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">类型:</span>
                <span class="detail-value">{{ camera.CameraType || '-' }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">位置:</span>
                <span class="detail-value">
                  {{ formatCoordinates(camera.geometry?.coordinates) }}
                </span>
              </div>
              <div class="camera-actions">
                <button @click="locateFeature(camera)" class="action-button">定位</button>
                <button @click="viewCamera(camera)" class="action-button primary">查看视频</button>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <!-- 轨迹信息 -->
      <div v-else-if="layerType === 'tracks'" class="tracks-info">
        <div class="info-summary">
          <p>共 {{ trackPointCount }} 个轨迹点</p>
          <p v-if="trackDevices.length > 0">共 {{ trackDevices.length }} 个设备</p>
        </div>
        
        <div class="track-list" v-if="trackDevices.length > 0">
          <div v-for="deviceId in trackDevices" :key="deviceId" class="track-item">
            <div class="track-header" @click="toggleTrackDetails(deviceId)">
              <span class="track-name">设备 {{ deviceId }}</span>
              <span class="toggle-icon">{{ expandedItems.includes(deviceId) ? '▼' : '▶' }}</span>
            </div>
            
            <div class="track-details" v-if="expandedItems.includes(deviceId)">
              <div class="detail-item">
                <span class="detail-label">轨迹点数:</span>
                <span class="detail-value">{{ getDevicePointCount(deviceId) }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">开始时间:</span>
                <span class="detail-value">{{ getDeviceStartTime(deviceId) }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">结束时间:</span>
                <span class="detail-value">{{ getDeviceEndTime(deviceId) }}</span>
              </div>
              <div class="track-actions">
                <button @click="locateTrack(deviceId)" class="action-button">定位</button>
                <button @click="playTrack(deviceId)" class="action-button primary">回放</button>
                <button @click="toggleTrackPoints(deviceId)" class="action-button">
                  {{ showTrackPointsFor.includes(deviceId) ? '隐藏点位' : '显示点位' }}
                </button>
              </div>
              
              <!-- 轨迹点列表 -->
              <div class="track-points-list" v-if="showTrackPointsFor.includes(deviceId)">
                <div class="track-points-header">轨迹点列表</div>
                <div class="track-points-container">
                  <div v-for="point in getDevicePoints(deviceId)" :key="point.Id" class="track-point-item">
                    <div class="track-point-header">
                      <span>点位 {{ point.Id }}</span>
                      <span>{{ formatTime(point.MarkTime) }}</span>
                    </div>
                    <div class="track-point-coords">
                      <div>经度: {{ point.geometry.coordinates[0].toFixed(6) }}°</div>
                      <div>纬度: {{ point.geometry.coordinates[1].toFixed(6) }}°</div>
                      <div>高度: {{ (point.geometry.coordinates[2] || 0).toFixed(2) }} 米</div>
                    </div>
                    <button @click="locateFeature(point)" class="action-button small">定位</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <!-- 模型信息 -->
      <div v-else-if="layerType === 'models'" class="models-info">
        <div class="info-summary">
          <p>共 {{ modelInfo?.data?.length || 0 }} 个3D模型</p>
        </div>
        
        <div class="model-list" v-if="modelInfo?.data && modelInfo.data.length > 0">
          <div v-for="model in modelInfo.data" :key="model.id" class="model-item">
            <div class="model-header" @click="toggleModelDetails(model.id)">
              <span class="model-name">{{ model.name || `模型 ${model.id}` }}</span>
              <span class="toggle-icon">{{ expandedItems.includes(model.id) ? '▼' : '▶' }}</span>
            </div>
            
            <div class="model-details" v-if="expandedItems.includes(model.id)">
              <div class="detail-item">
                <span class="detail-label">ID:</span>
                <span class="detail-value">{{ model.id }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">类型:</span>
                <span class="detail-value">{{ getModelTypeName(model.type) }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">路径:</span>
                <span class="detail-value">{{ model.url }}</span>
              </div>
              <div class="detail-item" v-if="model.initialHeight !== undefined">
                <span class="detail-label">初始高度:</span>
                <span class="detail-value">{{ model.initialHeight }}米</span>
              </div>
              <div class="detail-item" v-if="model.position">
                <span class="detail-label">位置:</span>
                <span class="detail-value">
                  <template v-if="model.position">
                    经度: {{ model.position.longitude.toFixed(6) }}°, 
                    纬度: {{ model.position.latitude.toFixed(6) }}°
                  </template>
                  <template v-else>未设置</template>
                </span>
              </div>
              <div class="model-actions">
                <button @click="locateModel(model.id)" class="action-button">定位</button>
                <button @click="toggleModelHeight(model.id)" class="action-button primary">高度调整</button>
              </div>
            </div>
          </div>
        </div>
        
        <div v-else class="no-data">
          <p>没有可用的模型数据</p>
        </div>
      </div>
      
      <!-- 区域信息 -->
      <div v-else-if="layerType === 'areas'" class="areas-info">
        <div class="info-summary">
          <p>共 {{ data?.length || 0 }} 个区域</p>
        </div>
        
        <div class="area-list" v-if="data && data.length > 0">
          <div v-for="area in data" :key="area.id" class="area-item">
            <div class="area-header" @click="toggleAreaDetails(area.id)">
              <span class="area-name">{{ area.name || `区域 ${area.id}` }}</span>
              <span class="toggle-icon">{{ expandedItems.includes(area.id) ? '▼' : '▶' }}</span>
            </div>
            
            <div class="area-details" v-if="expandedItems.includes(area.id)">
              <div class="detail-item">
                <span class="detail-label">ID:</span>
                <span class="detail-value">{{ area.id }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">类型:</span>
                <span class="detail-value">{{ area.geometry?.type || '-' }}</span>
              </div>
              <div class="detail-item">
                <span class="detail-label">顶点数:</span>
                <span class="detail-value">
                  {{ getAreaVertexCount(area) }}
                </span>
              </div>
              <div class="area-actions">
                <button @click="locateFeature(area)" class="action-button">定位</button>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <!-- 默认提示 -->
      <div v-else class="no-data">
        <p>没有可显示的数据</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import * as Cesium from 'cesium';

// 组件属性
const props = defineProps<{
  layerType: string;
  data?: any[];
  visible: boolean;
  viewer: Cesium.Viewer | null;
  modelInfo?: {
    data?: {
      id: string;
      name: string;
      type: string;
      url: string;
      initialHeight?: number;
      visible?: boolean;
      position?: {
        longitude: number;
        latitude: number;
        height: number;
      };
    }[];
  };
}>();

// 组件事件
const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'locate', feature: any): void;
  (e: 'locateTrack', deviceId: string): void;
  (e: 'locateModel', modelId?: string): void;
  (e: 'viewCamera', camera: any): void;
  (e: 'playTrack', deviceId: string): void;
  (e: 'toggleModelHeight', modelId?: string): void;
}>();

// 状态
const expandedItems = ref<(string | number)[]>([]);
const showTrackPointsFor = ref<string[]>([]);

// 计算属性
const title = computed(() => {
  switch(props.layerType) {
    case 'cameras': return '摄像头信息';
    case 'tracks': return '轨迹信息';
    case 'models': return '3D模型信息';
    case 'areas': return '区域信息';
    default: return '图层信息';
  }
});

// 轨迹相关计算属性
const trackPointCount = computed(() => {
  return props.data?.length || 0;
});

const trackDevices = computed(() => {
  if (!props.data) return [];
  
  // 获取所有唯一的设备ID
  const deviceIds = new Set<string>();
  props.data.forEach(point => {
    if (point.DeviceId) {
      deviceIds.add(point.DeviceId);
    }
  });
  
  return Array.from(deviceIds);
});

// 方法
const close = () => {
  emit('close');
};

// 切换详情显示
const toggleCameraDetails = (id: number) => {
  toggleItemDetails(id);
};

const toggleTrackDetails = (id: string) => {
  toggleItemDetails(id);
};

const toggleAreaDetails = (id: number | string) => {
  toggleItemDetails(id);
};

const toggleItemDetails = (id: number | string) => {
  const index = expandedItems.value.indexOf(id);
  if (index >= 0) {
    expandedItems.value.splice(index, 1);
  } else {
    expandedItems.value.push(id);
  }
};

// 格式化坐标
const formatCoordinates = (coordinates?: number[]) => {
  if (!coordinates || coordinates.length < 2) return '-';
  
  return `经度: ${coordinates[0].toFixed(6)}, 纬度: ${coordinates[1].toFixed(6)}`;
};

// 轨迹相关方法
const getDevicePointCount = (deviceId: string) => {
  if (!props.data) return 0;
  
  return props.data.filter(point => point.DeviceId === deviceId).length;
};

const getDeviceStartTime = (deviceId: string) => {
  if (!props.data) return '-';
  
  const devicePoints = props.data.filter(point => point.DeviceId === deviceId);
  if (devicePoints.length === 0) return '-';
  
  // 按时间排序
  devicePoints.sort((a, b) => {
    return new Date(a.MarkTime).getTime() - new Date(b.MarkTime).getTime();
  });
  
  // 返回第一个点的时间
  return formatTime(devicePoints[0].MarkTime);
};

const getDeviceEndTime = (deviceId: string) => {
  if (!props.data) return '-';
  
  const devicePoints = props.data.filter(point => point.DeviceId === deviceId);
  if (devicePoints.length === 0) return '-';
  
  // 按时间排序
  devicePoints.sort((a, b) => {
    return new Date(a.MarkTime).getTime() - new Date(b.MarkTime).getTime();
  });
  
  // 返回最后一个点的时间
  return formatTime(devicePoints[devicePoints.length - 1].MarkTime);
};

// 格式化时间
const formatTime = (timeString: string) => {
  try {
    const date = new Date(timeString);
    return date.toLocaleString();
  } catch (e) {
    return timeString;
  }
};

// 获取区域顶点数
const getAreaVertexCount = (area: any) => {
  if (!area.geometry || !area.geometry.coordinates) return 0;
  
  if (area.geometry.type === 'Polygon') {
    // 多边形的第一个环是外环
    const outerRing = area.geometry.coordinates[0];
    return Array.isArray(outerRing) ? outerRing.length : 0;
  }
  
  return 0;
};

// 定位相关方法
const locateFeature = (feature: any) => {
  emit('locate', feature);
};

const locateTrack = (deviceId: string) => {
  emit('locateTrack', deviceId);
};

const locateModel = (modelId?: string) => {
  emit('locateModel', modelId);
};

// 其他操作
const viewCamera = (camera: any) => {
  emit('viewCamera', camera);
};

const playTrack = (deviceId: string) => {
  emit('playTrack', deviceId);
};

const toggleModelHeight = (modelId?: string) => {
  emit('toggleModelHeight', modelId);
};

// 切换轨迹点列表显示
const toggleTrackPoints = (deviceId: string) => {
  const index = showTrackPointsFor.value.indexOf(deviceId);
  if (index >= 0) {
    showTrackPointsFor.value.splice(index, 1);
  } else {
    showTrackPointsFor.value.push(deviceId);
  }
};

// 获取设备的轨迹点
const getDevicePoints = (deviceId: string) => {
  if (!props.data) return [];
  
  return props.data.filter(point => point.DeviceId === deviceId)
    .sort((a, b) => {
      if (!a.MarkTime || !b.MarkTime) return 0;
      return new Date(a.MarkTime).getTime() - new Date(b.MarkTime).getTime();
    });
};

// 模型相关方法
const getModelTypeName = (type: string): string => {
  const typeMap: Record<string, string> = {
    'glb': 'GLB模型',
    'tileset': '3D Tiles',
    'pointcloud': '点云数据',
    'b3dm': 'B3DM模型'
  };
  return typeMap[type] || type;
};

const toggleModelDetails = (modelId: string) => {
  toggleItemDetails(modelId);
};
</script>

<style scoped>
.layer-info-panel {
  position: absolute;
  left: 200px;
  bottom: 30px;
  background: rgba(42, 42, 42, 0.9);
  border-radius: 6px;
  color: white;
  width: 320px;
  max-height: 500px;
  overflow: auto;
  z-index: 1000;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
  font-family: Arial, sans-serif;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 15px;
  background: rgba(0, 0, 0, 0.3);
  border-top-left-radius: 6px;
  border-top-right-radius: 6px;
}

.panel-header h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 500;
}

.close-button {
  background: transparent;
  border: none;
  color: white;
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
  padding: 0;
}

.panel-body {
  padding: 15px;
  max-height: 400px;
  overflow-y: auto;
}

.info-summary {
  margin-bottom: 15px;
  padding-bottom: 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.info-summary p {
  margin: 5px 0;
}

/* 列表样式 */
.camera-list, .track-list, .area-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.camera-item, .track-item, .area-item {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 4px;
  overflow: hidden;
}

.camera-header, .track-header, .area-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: rgba(0, 0, 0, 0.2);
  cursor: pointer;
}

.camera-name, .track-name, .area-name {
  font-weight: 500;
  font-size: 14px;
}

.toggle-icon {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
}

.camera-details, .track-details, .area-details, .model-details {
  padding: 10px;
  background: rgba(0, 0, 0, 0.1);
  border-top: 1px solid rgba(255, 255, 255, 0.05);
}

.detail-item {
  display: flex;
  margin-bottom: 6px;
  font-size: 13px;
}

.detail-label {
  flex: 0 0 80px;
  color: rgba(255, 255, 255, 0.7);
}

.detail-value {
  flex: 1;
  word-break: break-all;
}

.camera-actions, .track-actions, .model-actions, .area-actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}

.action-button {
  padding: 5px 10px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  color: white;
  font-size: 12px;
  cursor: pointer;
}

.action-button:hover {
  background: rgba(255, 255, 255, 0.2);
}

.action-button.primary {
  background: rgba(52, 152, 219, 0.6);
  border-color: rgba(52, 152, 219, 0.8);
}

.action-button.primary:hover {
  background: rgba(52, 152, 219, 0.8);
}

.no-data {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100px;
  color: rgba(255, 255, 255, 0.5);
}

/* 轨迹点列表样式 */
.track-points-list {
  margin-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  padding-top: 10px;
}

.track-points-header {
  font-weight: bold;
  font-size: 13px;
  margin-bottom: 8px;
  color: rgba(255, 255, 255, 0.8);
}

.track-points-container {
  max-height: 200px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.track-point-item {
  background: rgba(0, 0, 0, 0.2);
  border-radius: 3px;
  padding: 6px;
  font-size: 12px;
}

.track-point-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 4px;
  font-weight: bold;
  color: rgba(255, 255, 255, 0.9);
}

.track-point-coords {
  color: rgba(255, 255, 255, 0.8);
  margin-bottom: 4px;
}

.action-button.small {
  padding: 2px 6px;
  font-size: 11px;
}

.model-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.model-item {
  background: rgba(255, 255, 255, 0.08);
  border-radius: 4px;
  overflow: hidden;
}

.model-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 10px;
  background: rgba(0, 0, 0, 0.25);
  cursor: pointer;
}

.model-name {
  font-weight: 500;
  font-size: 13px;
}

.model-details {
  padding: 8px 10px;
  background: rgba(0, 0, 0, 0.1);
  border-top: 1px solid rgba(255, 255, 255, 0.05);
  font-size: 12px;
}

.models-info .detail-item {
  margin-bottom: 4px;
  font-size: 12px;
  line-height: 1.3;
}

.models-info .detail-label {
  flex: 0 0 65px;
  color: rgba(255, 255, 255, 0.7);
}

.models-info .model-actions {
  margin-top: 8px;
}
</style> 