<template>
  <div class="cesium-panel left-panel">
    <div class="cesium-panel-header">项目配置</div>
    <div class="cesium-panel-content">
      <!-- 基本信息 -->
      <div class="cesium-panel-subheader">基本信息</div>
      <div class="cesium-form-group">
        <label for="project-name">项目名称</label>
        <input id="project-name" v-model="project.projectName" type="text" class="cesium-input" placeholder="输入项目名称">
      </div>
      
      <!-- 中心点坐标 -->
      <div class="cesium-panel-subheader">地图中心点</div>
      <div class="coord-group">
        <div class="coord-inputs">
          <div>
            <label for="longitude">经度</label>
            <input id="longitude" v-model.number="project.mapOptions.center.longitude" type="number" step="0.00001" class="cesium-input">
            <small>度</small>
          </div>
          <div>
            <label for="latitude">纬度</label>
            <input id="latitude" v-model.number="project.mapOptions.center.latitude" type="number" step="0.00001" class="cesium-input">
            <small>度</small>
          </div>
        </div>
        <div>
          <label for="height">高度</label>
          <input id="height" v-model.number="project.mapOptions.center.height" type="number" step="100" class="cesium-input">
          <small>米</small>
        </div>
      </div>
      
      <div class="cesium-button-group">
        <button @click="locateOnMap" class="cesium-button small">从地图选择位置</button>
        <button @click="flyTo" class="cesium-button small">移动到此位置</button>
      </div>
      
      <!-- 功能模块选择 -->
      <div class="cesium-panel-subheader">功能模块</div>
      <div class="module-buttons">
        <button 
          class="module-button" 
          :class="{ active: project.features?.cameras?.enabled }"
          @click="openModule('cameras')"
        >
          <div class="module-icon">📷</div>
          <div class="module-label">摄像头</div>
        </button>
        
        <button 
          class="module-button" 
          :class="{ active: project.features?.tracks?.enabled }"
          @click="openModule('tracks')"
        >
          <div class="module-icon">🛣️</div>
          <div class="module-label">轨迹</div>
        </button>
        
        <button 
          class="module-button" 
          :class="{ active: project.features?.models?.enabled }"
          @click="openModule('models')"
        >
          <div class="module-icon">🏙️</div>
          <div class="module-label">3D模型</div>
        </button>
        
        <button 
          class="module-button" 
          :class="{ active: project.features?.areas?.enabled }"
          @click="openModule('areas')"
        >
          <div class="module-icon">📍</div>
          <div class="module-label">区域</div>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineProps, defineEmits } from 'vue';
import type { MapConfig } from '/@/types/mapConfig';

const props = defineProps<{
  project: MapConfig;
  viewer: any; // 使用any类型，避免Cesium未定义的问题
}>();

const emit = defineEmits([
  'update:project',
  'openModule',
  'locateOnMap',
  'flyTo'
]);

// 确保project.features对象存在所有必要的键
const ensureFeaturesExist = () => {
  const project = props.project;
  
  if (!project.features) {
    project.features = {} as any;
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
  
  emit('update:project', project);
};

// 打开模块配置
const openModule = (moduleName: 'cameras' | 'tracks' | 'models' | 'areas') => {
  ensureFeaturesExist();
  
  // 确保该模块已启用
  if (!props.project.features[moduleName].enabled) {
    props.project.features[moduleName].enabled = true;
    emit('update:project', props.project);
  }
  
  emit('openModule', moduleName);
};

// 从地图选择位置
const locateOnMap = () => {
  emit('locateOnMap');
};

// 移动到中心点位置
const flyTo = () => {
  emit('flyTo');
};
</script>

<style scoped>
/* 控制面板样式 */
.cesium-panel {
  position: absolute;
  background: rgba(30, 30, 30, 0.9);
  border-radius: 4px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
  color: white;
  width: 280px;
  z-index: 100;
  font-family: Arial, sans-serif;
  max-height: calc(100% - 20px);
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

.cesium-button.small {
  font-size: 12px;
  padding: 5px 8px;
}

.cesium-button:hover {
  background-color: #2980b9;
}

.cesium-button-group {
  display: flex;
  gap: 8px;
}

.cesium-button-group .cesium-button {
  flex: 1;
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
  border-color: rgba(52, 152, 219, 0.6);
}

.module-icon {
  font-size: 20px;
  margin-bottom: 8px;
}

.module-label {
  font-size: 12px;
}
</style> 