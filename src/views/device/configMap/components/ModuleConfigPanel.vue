<template>
  <div v-if="activeModule" class="module-config-panel">
    <div class="config-panel-header">
      <h3>{{ getModuleTitle(activeModule) }}</h3>
      <button @click="closePanel" class="close-button">×</button>
    </div>
    
    <div class="config-panel-content">
      <!-- 摄像头配置 -->
      <div v-if="activeModule === 'cameras'" class="module-config-body">
        <div class="cesium-camera-config">
          <div class="cesium-subheader">摄像头列表</div>
          
          <div v-if="!project.features?.cameras?.data || project.features.cameras.data.length === 0" class="cesium-empty-state">
            <div class="empty-icon">📷</div>
            <p>暂无摄像头数据</p>
            <button @click="addCamera" class="cesium-button">添加摄像头</button>
          </div>
          
          <div v-else class="cesium-list">
            <div v-for="(camera, index) in project.features.cameras.data" :key="index" class="cesium-list-item">
              <div class="item-content">
                <div class="item-title">{{ camera.Name || `摄像头 ${camera.Id || index+1}` }}</div>
                <div class="item-subtitle" v-if="camera.geometry">
                  坐标: {{ formatCoord(camera.geometry.coordinates) }}
                </div>
                <div class="item-details">
                  <div class="detail-item" v-if="camera.CameraType">
                    <span class="detail-label">类型:</span> {{ camera.CameraType }}
                  </div>
                  <div class="detail-item" v-if="camera.DeviceSN">
                    <span class="detail-label">设备SN:</span> {{ camera.DeviceSN }}
                  </div>
                </div>
              </div>
              <div class="item-actions">
                <button @click="editCamera(index)" class="item-btn edit-btn">编辑</button>
                <button @click="locateCamera(camera)" class="item-btn locate-btn">定位</button>
                <button @click="removeCamera(index)" class="item-btn delete-btn">删除</button>
              </div>
            </div>
          </div>
          
          <div class="cesium-section-footer" v-if="project.features?.cameras?.data && project.features.cameras.data.length > 0">
            <button @click="addCamera" class="cesium-button">添加摄像头</button>
          </div>
        </div>
      </div>
      
      <!-- 轨迹配置 -->
      <div v-else-if="activeModule === 'tracks'" class="module-config-body">
        <div class="cesium-tracks-config">
          <div class="cesium-subheader">轨迹列表</div>
          
          <div v-if="!project.features?.tracks?.data || project.features.tracks.data.length === 0" class="cesium-empty-state">
            <div class="empty-icon">🛣️</div>
            <p>暂无轨迹数据</p>
            <button @click="uploadTrackData" class="cesium-button">上传轨迹数据</button>
          </div>
          
          <div v-else class="cesium-list">
            <div v-for="track in getTracksGroupByDevice()" :key="track.deviceId" class="cesium-list-item">
              <div class="item-content">
                <div class="item-title">{{ track.deviceName || `设备 ${track.deviceId}` }}</div>
                <div class="item-subtitle">
                  {{ track.points }} 个轨迹点 | {{ track.startTime }} 至 {{ track.endTime }}
                </div>
              </div>
              <div class="item-actions">
                <button @click="locateTrack(track)" class="item-btn locate-btn">定位</button>
                <button @click="removeTrack(track.deviceId)" class="item-btn delete-btn">删除</button>
              </div>
            </div>
          </div>
          
          <div class="cesium-section-footer" v-if="project.features?.tracks?.data && project.features.tracks.data.length > 0">
            <button @click="uploadTrackData" class="cesium-button">上传轨迹数据</button>
          </div>
        </div>
      </div>
      
      <!-- 模型配置 -->
      <div v-else-if="activeModule === 'models'" class="module-config-body">
        <div class="cesium-models-config">
          <div class="cesium-subheader">3D模型列表</div>
          
          <div v-if="!project.features?.models?.data || project.features.models.data.length === 0" class="cesium-empty-state">
            <div class="empty-icon">🏙️</div>
            <p>暂无3D模型数据</p>
            <button @click="addModel" class="cesium-button">添加3D模型</button>
          </div>
          
          <div v-else class="cesium-list">
            <div v-for="(model, index) in project.features.models.data" :key="index" class="cesium-list-item">
              <div class="item-content">
                <div class="item-title">{{ model.name || `模型 ${model.id || index+1}` }}</div>
                <div class="item-subtitle">
                  类型: {{ getModelTypeName(model.type) }}
                </div>
                <div class="item-details" v-if="model.position">
                  <div class="detail-item">
                    <span class="detail-label">位置:</span> 
                    经度 {{ model.position.longitude.toFixed(4) }}, 
                    纬度 {{ model.position.latitude.toFixed(4) }}
                  </div>
                </div>
              </div>
              <div class="item-actions">
                <button @click="editModel(index)" class="item-btn edit-btn">编辑</button>
                <button @click="locateModel(model)" class="item-btn locate-btn">定位</button>
                <button @click="removeModel(index)" class="item-btn delete-btn">删除</button>
              </div>
            </div>
          </div>
          
          <div class="cesium-section-footer" v-if="project.features?.models?.data && project.features.models.data.length > 0">
            <button @click="addModel" class="cesium-button">添加3D模型</button>
          </div>
        </div>
      </div>
      
      <!-- 区域配置 -->
      <div v-else-if="activeModule === 'areas'" class="module-config-body">
        <div class="cesium-areas-config">
          <div class="cesium-subheader">区域列表</div>
          
          <div v-if="!project.features?.areas?.data || project.features.areas.data.length === 0" class="cesium-empty-state">
            <div class="empty-icon">📍</div>
            <p>暂无区域数据</p>
            <button @click="drawArea" class="cesium-button">绘制新区域</button>
          </div>
          
          <div v-else class="cesium-list">
            <div v-for="(area, index) in project.features.areas.data" :key="index" class="cesium-list-item">
              <div class="item-content">
                <div class="item-title">{{ area.name || `区域 ${area.id || index+1}` }}</div>
                <div class="item-subtitle">
                  类型: {{ area.geometry?.type || '多边形' }}
                </div>
                <div class="item-details" v-if="area.geometry?.coordinates">
                  <div class="detail-item">
                    <span class="detail-label">顶点数:</span> 
                    {{ getAreaVerticesCount(area) }}
                  </div>
                </div>
              </div>
              <div class="item-actions">
                <button @click="editArea(index)" class="item-btn edit-btn">编辑</button>
                <button @click="locateArea(area)" class="item-btn locate-btn">定位</button>
                <button @click="removeArea(index)" class="item-btn delete-btn">删除</button>
              </div>
            </div>
          </div>
          
          <div class="cesium-section-footer" v-if="project.features?.areas?.data && project.features.areas.data.length > 0">
            <button @click="drawArea" class="cesium-button">绘制新区域</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { defineProps, defineEmits } from 'vue';
import type { MapConfig } from '/@/types/mapConfig';

const props = defineProps<{
  project: MapConfig;
  activeModule: 'cameras' | 'tracks' | 'models' | 'areas' | null;
  viewer: any;
}>();

const emit = defineEmits([
  'close',
  'addCamera',
  'editCamera',
  'locateCamera',
  'removeCamera',
  'uploadTrackData',
  'locateTrack',
  'removeTrack',
  'addModel',
  'editModel',
  'locateModel',
  'removeModel',
  'drawArea',
  'editArea',
  'locateArea',
  'removeArea'
]);

// 获取模块标题
const getModuleTitle = (moduleName: string): string => {
  const titles: Record<string, string> = {
    'cameras': '摄像头配置',
    'tracks': '轨迹配置',
    'models': '3D模型配置',
    'areas': '区域配置'
  };
  return titles[moduleName] || '模块配置';
};

// 关闭面板
const closePanel = () => {
  emit('close');
};

// 格式化坐标显示
const formatCoord = (coords: number[]): string => {
  if (!coords || coords.length < 2) return '未设置';
  return `经度 ${coords[0].toFixed(5)}°, 纬度 ${coords[1].toFixed(5)}°`;
};

// 获取模型类型名称
const getModelTypeName = (type: string): string => {
  const types: Record<string, string> = {
    'glb': 'GLB模型',
    'tileset': '3D Tiles',
    'pointcloud': '点云',
    'b3dm': 'B3DM模型'
  };
  return types[type] || type;
};

// 获取区域顶点数
const getAreaVerticesCount = (area: any): number => {
  if (!area.geometry || !area.geometry.coordinates) return 0;
  
  if (area.geometry.type === 'Polygon') {
    // 多边形的第一个环是外环
    const outerRing = area.geometry.coordinates[0];
    return Array.isArray(outerRing) ? outerRing.length : 0;
  }
  
  return 0;
};

// 获取按设备分组的轨迹
const getTracksGroupByDevice = () => {
  if (!props.project.features?.tracks?.data) return [];
  
  const deviceMap = new Map();
  
  props.project.features.tracks.data.forEach(point => {
    if (!point.DeviceId) return;
    
    if (!deviceMap.has(point.DeviceId)) {
      deviceMap.set(point.DeviceId, {
        deviceId: point.DeviceId,
        deviceName: point.DeviceName || '',
        points: 0,
        startTime: '',
        endTime: ''
      });
    }
    
    const device = deviceMap.get(point.DeviceId);
    device.points++;
    
    // 更新开始和结束时间
    if (point.MarkTime) {
      const pointTime = new Date(point.MarkTime);
      if (!device.startTime || pointTime < new Date(device.startTime)) {
        device.startTime = point.MarkTime;
      }
      if (!device.endTime || pointTime > new Date(device.endTime)) {
        device.endTime = point.MarkTime;
      }
    }
  });
  
  return Array.from(deviceMap.values());
};

// 摄像头操作
const addCamera = () => {
  emit('addCamera');
};

const editCamera = (index: number) => {
  emit('editCamera', index);
};

const locateCamera = (camera: any) => {
  emit('locateCamera', camera);
};

const removeCamera = (index: number) => {
  emit('removeCamera', index);
};

// 轨迹操作
const uploadTrackData = () => {
  emit('uploadTrackData');
};

const locateTrack = (track: any) => {
  emit('locateTrack', track);
};

const removeTrack = (deviceId: string) => {
  emit('removeTrack', deviceId);
};

// 模型操作
const addModel = () => {
  emit('addModel');
};

const editModel = (index: number) => {
  emit('editModel', index);
};

const locateModel = (model: any) => {
  emit('locateModel', model);
};

const removeModel = (index: number) => {
  emit('removeModel', index);
};

// 区域操作
const drawArea = () => {
  emit('drawArea');
};

const editArea = (index: number) => {
  emit('editArea', index);
};

const locateArea = (area: any) => {
  emit('locateArea', area);
};

const removeArea = (index: number) => {
  emit('removeArea', index);
};
</script>

<style scoped>
.module-config-panel {
  position: absolute;
  top: 10px;
  right: 10px;
  background: rgba(30, 30, 30, 0.9);
  border-radius: 4px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
  color: white;
  width: 350px;
  max-height: calc(100% - 20px);
  overflow-y: auto;
  z-index: 100;
  font-family: Arial, sans-serif;
}

.config-panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background-color: #444;
  padding: 10px 15px;
  border-top-left-radius: 4px;
  border-top-right-radius: 4px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.config-panel-header h3 {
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

.config-panel-content {
  padding: 0;
}

.module-config-body {
  padding: 15px;
}

.cesium-subheader {
  font-weight: bold;
  font-size: 14px;
  margin-bottom: 15px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.cesium-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 30px 0;
  background: rgba(0, 0, 0, 0.1);
  border-radius: 4px;
  text-align: center;
}

.empty-icon {
  font-size: 40px;
  margin-bottom: 15px;
}

.cesium-empty-state p {
  margin: 0 0 20px;
  color: rgba(255, 255, 255, 0.7);
}

.cesium-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 15px;
}

.cesium-list-item {
  display: flex;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 4px;
  overflow: hidden;
  transition: background-color 0.2s;
}

.cesium-list-item:hover {
  background: rgba(255, 255, 255, 0.08);
}

.item-content {
  flex: 1;
  padding: 10px;
}

.item-title {
  font-weight: 500;
  font-size: 14px;
  margin-bottom: 4px;
}

.item-subtitle {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
  margin-bottom: 6px;
}

.item-details {
  font-size: 12px;
}

.detail-item {
  margin-top: 3px;
  color: rgba(255, 255, 255, 0.7);
}

.detail-label {
  color: rgba(255, 255, 255, 0.5);
}

.item-actions {
  display: flex;
  flex-direction: column;
  border-left: 1px solid rgba(255, 255, 255, 0.05);
}

.item-btn {
  background: transparent;
  border: none;
  color: white;
  padding: 5px 8px;
  cursor: pointer;
  font-size: 12px;
  flex: 1;
  transition: background-color 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 50px;
}

.item-btn:hover {
  background: rgba(255, 255, 255, 0.1);
}

.item-btn.edit-btn:hover {
  background: rgba(52, 152, 219, 0.2);
}

.item-btn.locate-btn:hover {
  background: rgba(46, 204, 113, 0.2);
}

.item-btn.delete-btn:hover {
  background: rgba(231, 76, 60, 0.2);
}

.cesium-section-footer {
  margin-top: 15px;
}

.cesium-button {
  background-color: #3498db;
  color: white;
  border: none;
  border-radius: 3px;
  padding: 8px 12px;
  font-size: 13px;
  cursor: pointer;
  width: 100%;
  transition: background-color 0.2s;
}

.cesium-button:hover {
  background-color: #2980b9;
}
</style> 