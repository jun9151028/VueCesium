<template>
  <div class="camera-config-form">
    <div class="form-header">
      <h3>摄像头配置</h3>
      <button @click="addNewCamera" class="add-btn">
        <span class="icon">+</span> 添加摄像头
      </button>
    </div>
    
    <div v-if="cameraData.length === 0" class="empty-state">
      <div class="empty-icon">📷</div>
      <p>暂无摄像头数据，点击"添加摄像头"开始配置</p>
    </div>
    
    <div v-else class="camera-list">
      <div v-for="(camera, index) in cameraData" :key="camera.Id || index" class="camera-item">
        <div class="camera-header" @click="toggleCameraExpand(index)">
          <div class="camera-title">
            {{ camera.Name || `摄像头 ${index + 1}` }}
          </div>
          <div class="camera-toggle">
            <span class="toggle-icon">{{ expandedCameras.includes(index) ? '▼' : '▶' }}</span>
          </div>
        </div>
        
        <div v-if="expandedCameras.includes(index)" class="camera-body">
          <div class="form-grid">
            <div class="form-column">
              <div class="form-group">
                <label>摄像头名称</label>
                <input v-model="camera.Name" type="text" placeholder="输入摄像头名称">
              </div>
              
              <div class="form-group">
                <label>设备编号</label>
                <input v-model="camera.Id" type="text" placeholder="输入设备编号">
              </div>
              
              <div class="form-group">
                <label>项目编号</label>
                <input v-model="camera.ProjectId" type="text" placeholder="输入项目编号">
              </div>
              
              <div class="form-group">
                <label>摄像头类型</label>
                <select v-model="camera.CameraType" class="camera-select">
                  <option value="球机">球机</option>
                  <option value="枪机">枪机</option>
                </select>
              </div>
            </div>
            
            <div class="form-column">
              <div class="form-group">
                <label>设备SN</label>
                <input v-model="camera.DeviceSN" type="text" placeholder="输入设备SN">
              </div>
              
              <div class="form-group">
                <label>视频流URL</label>
                <input v-model="camera.VideoURL" type="text" placeholder="输入视频地址">
              </div>
              
              <div class="form-group">
                <label>备注</label>
                <textarea v-model="camera.Remark" rows="2" placeholder="输入备注信息"></textarea>
              </div>
            </div>
          </div>
          
          <div class="location-group">
            <div class="location-header">
              <label>位置信息</label>
              <button @click="pickLocationFor(index)" class="pick-location-btn">
                从地图选择
              </button>
            </div>
            
            <div class="location-inputs">
              <div class="input-group">
                <label>经度</label>
                <input 
                  v-model.number="camera.geometry.coordinates[0]" 
                  type="number" 
                  step="0.000001"
                  placeholder="经度"
                >
              </div>
              <div class="input-group">
                <label>纬度</label>
                <input 
                  v-model.number="camera.geometry.coordinates[1]" 
                  type="number" 
                  step="0.000001"
                  placeholder="纬度"
                >
              </div>
              <div class="input-group">
                <label>高度(米)</label>
                <input 
                  v-model.number="camera.geometry.coordinates[2]" 
                  type="number" 
                  placeholder="高度"
                >
              </div>
            </div>
          </div>
          
          <div class="form-actions">
            <button @click="locateCamera(camera)" class="locate-btn">
              <span class="icon">🔍</span> 定位
            </button>
            <button @click="removeCamera(index)" class="remove-btn">
              <span class="icon">🗑️</span> 删除
            </button>
          </div>
        </div>
      </div>
    </div>
    
    <CoordinatePicker 
      v-if="activePickingIndex !== null"
      :viewer="viewer"
      :multiplePoints="false"
      @pick-complete="handleLocationPicked"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, defineProps, defineEmits, watch } from 'vue';
import * as Cesium from 'cesium';
import CoordinatePicker from './CoordinatePicker.vue';

interface Camera {
  Id: number | string;
  Name: string;
  CameraType?: string;
  ProjectId?: string;
  DeviceSN?: string;
  VideoURL?: string;
  Remark?: string;
  geometry: {
    coordinates: number[];
  };
  [key: string]: any;
}

const props = defineProps<{
  cameraData: Camera[];
  viewer: Cesium.Viewer | null;
}>();

const emit = defineEmits(['update:cameraData']);

// 已展开的摄像头
const expandedCameras = ref<number[]>([]);

// 正在选择位置的摄像头索引
const activePickingIndex = ref<number | null>(null);

// 切换摄像头展开/折叠
const toggleCameraExpand = (index: number) => {
  const idx = expandedCameras.value.indexOf(index);
  if (idx >= 0) {
    expandedCameras.value.splice(idx, 1);
  } else {
    expandedCameras.value.push(index);
  }
};

// 添加新摄像头
const addNewCamera = () => {
  const newCamera: Camera = {
    Id: Date.now(), // 临时ID，实际应该由后端生成
    Name: `摄像头 ${props.cameraData.length + 1}`,
    CameraType: '球机',
    ProjectId: '',
    DeviceSN: '',
    VideoURL: '',
    Remark: '',
    geometry: {
      coordinates: [120.0, 30.0, 0] // 默认位置，可以调整
    }
  };
  
  // 添加到数据中
  const newCameraData = [...props.cameraData, newCamera];
  emit('update:cameraData', newCameraData);
  
  // 自动展开新添加的摄像头
  expandedCameras.value.push(props.cameraData.length);
};

// 删除摄像头
const removeCamera = (index: number) => {
  // 创建新数组，去除指定索引的摄像头
  const newCameraData = [...props.cameraData];
  newCameraData.splice(index, 1);
  emit('update:cameraData', newCameraData);
  
  // 更新已展开的摄像头索引
  const expandedIndex = expandedCameras.value.indexOf(index);
  if (expandedIndex >= 0) {
    expandedCameras.value.splice(expandedIndex, 1);
  }
  
  // 更新已展开的摄像头索引，如果索引大于删除的索引，需要减1
  expandedCameras.value = expandedCameras.value.map(idx => {
    return idx > index ? idx - 1 : idx;
  });
};

// 定位到摄像头
const locateCamera = (camera: Camera) => {
  if (!props.viewer) return;
  
  if (camera.geometry && Array.isArray(camera.geometry.coordinates) && camera.geometry.coordinates.length >= 2) {
    props.viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(
        camera.geometry.coordinates[0],
        camera.geometry.coordinates[1],
        (camera.geometry.coordinates[2] || 0) + 500
      ),
      orientation: {
        heading: 0,
        pitch: -Cesium.Math.PI_OVER_FOUR,
        roll: 0
      }
    });
    
    // 在地图上添加临时标记
    addCameraMarker(camera);
  }
};

// 添加摄像头标记到地图
const addCameraMarker = (camera: Camera) => {
  if (!props.viewer) return;
  
  // 清除之前的标记
  props.viewer.entities.removeAll();
  
  // 添加新标记
  props.viewer.entities.add({
    position: Cesium.Cartesian3.fromDegrees(
      camera.geometry.coordinates[0],
      camera.geometry.coordinates[1],
      camera.geometry.coordinates[2] || 0
    ),
    billboard: {
      image: '/model/icons/camera.png', // 假设有一个摄像头图标
      width: 32,
      height: 32,
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM
    },
    label: {
      text: camera.Name,
      font: '12px sans-serif',
      fillColor: Cesium.Color.WHITE,
      style: Cesium.LabelStyle.FILL_AND_OUTLINE,
      outlineWidth: 2,
      verticalOrigin: Cesium.VerticalOrigin.TOP,
      pixelOffset: new Cesium.Cartesian2(0, -32)
    }
  });
};

// 为特定摄像头选择位置
const pickLocationFor = (index: number) => {
  activePickingIndex.value = index;
};

// 处理位置选择完成
const handleLocationPicked = (coordinates: Array<{longitude: number, latitude: number, height: number}>) => {
  if (activePickingIndex.value === null || coordinates.length === 0) return;
  
  const idx = activePickingIndex.value;
  const coordinate = coordinates[0];
  
  // 更新摄像头位置
  if (idx >= 0 && idx < props.cameraData.length) {
    const newCameraData = [...props.cameraData];
    newCameraData[idx].geometry.coordinates = [coordinate.longitude, coordinate.latitude, coordinate.height];
    emit('update:cameraData', newCameraData);
    
    // 定位到新位置
    locateCamera(newCameraData[idx]);
  }
  
  // 重置选择状态
  activePickingIndex.value = null;
};

// 监听props变化
watch(
  () => props.cameraData,
  (newValue) => {
    if (newValue.length === 0) {
      expandedCameras.value = [];
    }
  }
);
</script>

<style scoped>
.camera-config-form {
  margin-bottom: 20px;
}

.form-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 15px;
}

.form-header h3 {
  margin: 0;
  color: #333;
}

.add-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  background-color: #4CAF50;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
}

.add-btn:hover {
  background-color: #45a049;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 30px;
  background-color: #f9f9f9;
  border-radius: 4px;
  text-align: center;
}

.empty-icon {
  font-size: 36px;
  margin-bottom: 10px;
}

.empty-state p {
  color: #666;
  margin: 0;
}

.camera-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.camera-item {
  border: 1px solid #eee;
  border-radius: 4px;
  overflow: hidden;
}

.camera-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 15px;
  background-color: #f8f9fa;
  cursor: pointer;
}

.camera-title {
  font-weight: 500;
  color: #333;
}

.toggle-icon {
  font-size: 12px;
  color: #888;
}

.camera-body {
  padding: 15px;
  border-top: 1px solid #eee;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 15px;
  margin-bottom: 15px;
}

.form-column {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.form-group {
  margin-bottom: 0;
}

label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  color: #555;
}

input[type="text"],
input[type="number"],
select,
textarea {
  width: 100%;
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 13px;
}

.location-group {
  margin-bottom: 15px;
}

.location-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.pick-location-btn {
  padding: 4px 8px;
  background-color: #2196F3;
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
}

.pick-location-btn:hover {
  background-color: #0b7dda;
}

.location-inputs {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 10px;
}

.input-group label {
  font-size: 12px;
}

.form-actions {
  display: flex;
  gap: 10px;
  margin-top: 15px;
}

.locate-btn,
.remove-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border: none;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
}

.locate-btn {
  background-color: #e3f2fd;
  color: #1976d2;
}

.locate-btn:hover {
  background-color: #bbdefb;
}

.remove-btn {
  background-color: #ffebee;
  color: #c62828;
}

.remove-btn:hover {
  background-color: #ffcdd2;
}

.icon {
  font-size: 14px;
}

.camera-select {
  width: 100%;
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 13px;
  background-color: #f5f5f5;
  color: #333;
}
</style> 