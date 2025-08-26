<template>
  <div class="layer-control">
    <div class="control-header">
      <h3>图层控制</h3>
      <button class="toggle-button" @click="collapsed = !collapsed">
        {{ collapsed ? '展开' : '收起' }}
      </button>
    </div>
    
    <div class="control-body" v-if="!collapsed">
      <!-- 摄像头图层控制 -->
      <div class="layer-item" v-if="config?.features.cameras">
        <div class="layer-header">
          <input 
            type="checkbox" 
            :id="'layer-cameras'" 
            :checked="config.features.cameras.enabled"
            @change="toggleLayer('cameras')" 
          />
          <label :for="'layer-cameras'">摄像头</label>
        </div>
        
        <div class="layer-actions" v-if="config.features.cameras.enabled">
          <button @click="zoomToLayer('cameras')" title="定位到摄像头">
            <span class="icon">🔍</span>
          </button>
          <button @click="showLayerInfo('cameras')" title="查看摄像头信息">
            <span class="icon">ℹ️</span>
          </button>
        </div>
      </div>
      
      <!-- 轨迹图层控制 -->
      <div class="layer-item" v-if="config?.features.tracks">
        <div class="layer-header">
          <input 
            type="checkbox" 
            :id="'layer-tracks'" 
            :checked="config.features.tracks.enabled"
            @change="toggleLayer('tracks')" 
          />
          <label :for="'layer-tracks'">轨迹</label>
        </div>
        
        <div class="layer-actions" v-if="config.features.tracks.enabled">
          <button @click="zoomToLayer('tracks')" title="定位到轨迹">
            <span class="icon">🔍</span>
          </button>
          <button @click="showLayerInfo('tracks')" title="查看轨迹信息">
            <span class="icon">ℹ️</span>
          </button>
        </div>
      </div>
      
      <!-- 3D模型图层控制 -->
      <div class="layer-item" v-if="config?.features.models">
        <div class="layer-header">
          <input 
            type="checkbox" 
            :id="'layer-models'" 
            :checked="config.features.models.enabled"
            @change="toggleLayer('models')" 
          />
          <label :for="'layer-models'">3D模型</label>
        </div>
        
        <div class="layer-actions" v-if="config.features.models.enabled">
          <button @click="zoomToLayer('models')" title="定位到模型">
            <span class="icon">🔍</span>
          </button>
          <button @click="showLayerInfo('models')" title="查看模型信息">
            <span class="icon">ℹ️</span>
          </button>
        </div>
      </div>
      
      <!-- 区域图层控制 (供将来扩展) -->
      <div class="layer-item" v-if="config?.features.areas">
        <div class="layer-header">
          <input 
            type="checkbox" 
            :id="'layer-areas'" 
            :checked="config.features.areas?.enabled"
            @change="toggleLayer('areas')" 
          />
          <label :for="'layer-areas'">区域</label>
        </div>
        
        <div class="layer-actions" v-if="config.features.areas?.enabled">
          <button @click="zoomToLayer('areas')" title="定位到区域">
            <span class="icon">🔍</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { MapConfig } from '/@/types/mapConfig';
import * as Cesium from 'cesium';

// 组件属性
const props = defineProps<{
  viewer: Cesium.Viewer | null;
  config: MapConfig | null;
}>();

// 组件事件
const emit = defineEmits<{
  (e: 'toggleLayer', layerType: string, enabled: boolean): void;
  (e: 'zoomToLayer', layerType: string): void;
  (e: 'showInfo', layerType: string): void;
  (e: 'toggleModelControls'): void;
  (e: 'playTrack'): void;
}>();

// 界面状态
const collapsed = ref(false);

// 计算属性
const hasTrackData = computed(() => {
  return !!props.config?.features.tracks?.data && 
         Array.isArray(props.config.features.tracks.data) && 
         props.config.features.tracks.data.length > 0;
});

// 切换图层显示状态
const toggleLayer = (layerType: string) => {
  if (!props.config) return;
  
  // 获取当前状态
  const currentState = props.config.features[layerType]?.enabled || false;
  
  // 触发事件
  emit('toggleLayer', layerType, !currentState);
};

// 定位到图层
const zoomToLayer = (layerType: string) => {
  emit('zoomToLayer', layerType);
};

// 显示图层信息
const showLayerInfo = (layerType: string) => {
  emit('showInfo', layerType);
};

// 切换模型高度控制面板
const toggleModelControls = () => {
  emit('toggleModelControls');
};

// 播放轨迹
const playTrack = () => {
  emit('playTrack');
};
</script>

<style scoped>
.layer-control {
  position: absolute;
  top: 10px;
  left: 230px;
  background: rgba(42, 42, 42, 0.8);
  border-radius: 4px;
  color: white;
  width: 220px;
  z-index: 1000;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
  font-family: Arial, sans-serif;
}

.control-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.2);
}

.control-header h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 500;
}

.toggle-button {
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: white;
  border-radius: 3px;
  padding: 2px 5px;
  font-size: 12px;
  cursor: pointer;
}

.toggle-button:hover {
  background: rgba(255, 255, 255, 0.1);
}

.control-body {
  padding: 8px;
}

.layer-item {
  margin-bottom: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.layer-item:last-child {
  margin-bottom: 0;
  padding-bottom: 0;
  border-bottom: none;
}

.layer-header {
  display: flex;
  align-items: center;
  gap: 5px;
}

.layer-header label {
  font-size: 13px;
  user-select: none;
  cursor: pointer;
}

.layer-actions {
  display: flex;
  gap: 5px;
}

.layer-actions button {
  background: transparent;
  border: none;
  color: white;
  cursor: pointer;
  padding: 2px;
  border-radius: 3px;
}

.layer-actions button:hover {
  background: rgba(255, 255, 255, 0.2);
}

.icon {
  font-size: 14px;
  display: block;
}
</style> 