<template>
  <div class="track-config-form">
    <div class="form-header">
      <h3>轨迹配置</h3>
      <div class="header-actions">
        <button @click="addNewTrack" class="add-btn">
          <span class="icon">+</span> 添加轨迹
        </button>
        <button @click="startDrawingMode" class="draw-btn" v-if="!isDrawing">
          <span class="icon">✏️</span> 绘制轨迹
        </button>
        <button @click="stopDrawingMode" class="stop-btn" v-else>
          <span class="icon">⏹️</span> 完成绘制
        </button>
      </div>
    </div>
    
    <div v-if="isDrawing" class="drawing-instructions">
      <div class="instruction-icon">✏️</div>
      <div class="instruction-text">
        <strong>绘制模式已启用</strong>
        <p>依次点击地图添加轨迹点，完成后点击"完成绘制"</p>
      </div>
    </div>
    
    <div v-if="!trackData || trackData.length === 0" class="empty-state">
      <div class="empty-icon">🛣️</div>
      <p>暂无轨迹数据，点击"添加轨迹"或"绘制轨迹"开始配置</p>
    </div>
    
    <div v-else class="track-list">
      <div v-for="(trackGroup, deviceId) in groupedTracks" :key="deviceId" class="track-group">
        <div class="track-header" @click="toggleTrackExpand(deviceId)">
          <div class="track-title">
            设备 {{ deviceId }}
          </div>
          <div class="track-info">
            {{ trackGroup.length }} 个轨迹点
          </div>
          <div class="track-toggle">
            <span class="toggle-icon">{{ expandedTracks.includes(deviceId) ? '▼' : '▶' }}</span>
          </div>
        </div>
        
        <div v-if="expandedTracks.includes(deviceId)" class="track-body">
          <div class="track-controls">
            <button @click="viewTrackOnMap(deviceId)" class="view-btn">
              <span class="icon">👁️</span> 地图显示
            </button>
            <button @click="addPointToTrack(deviceId)" class="add-point-btn">
              <span class="icon">+</span> 添加点位
            </button>
            <button @click="removeTrack(deviceId)" class="remove-btn">
              <span class="icon">🗑️</span> 删除轨迹
            </button>
          </div>
          
          <div class="track-points">
            <div v-for="(point, index) in trackGroup" :key="point.Id || index" class="track-point">
              <div class="point-header" @click="togglePointExpand(point.Id || `${deviceId}_${index}`)">
                <div class="point-title">
                  点位 {{ index + 1 }}
                </div>
                <div class="point-time" v-if="point.MarkTime">
                  {{ formatTime(point.MarkTime) }}
                </div>
                <div class="point-toggle">
                  <span class="toggle-icon">
                    {{ expandedPoints.includes(point.Id || `${deviceId}_${index}`) ? '▼' : '▶' }}
                  </span>
                </div>
              </div>
              
              <div v-if="expandedPoints.includes(point.Id || `${deviceId}_${index}`)" class="point-body">
                <div class="point-form">
                  <div class="form-group">
                    <label>点位时间</label>
                    <input v-model="point.MarkTime" type="datetime-local" placeholder="选择时间">
                  </div>
                  
                  <div class="form-group">
                    <label>位置信息</label>
                    <div class="location-inputs">
                      <div class="input-group">
                        <label>经度</label>
                        <input 
                          v-model.number="point.geometry.coordinates[0]" 
                          type="number" 
                          step="0.000001"
                          placeholder="经度"
                        >
                      </div>
                      <div class="input-group">
                        <label>纬度</label>
                        <input 
                          v-model.number="point.geometry.coordinates[1]" 
                          type="number" 
                          step="0.000001"
                          placeholder="纬度"
                        >
                      </div>
                      <div class="input-group">
                        <label>高度(米)</label>
                        <input 
                          v-model.number="point.geometry.coordinates[2]" 
                          type="number" 
                          placeholder="高度"
                        >
                      </div>
                    </div>
                    <button @click="pickLocationForPoint(deviceId, index)" class="pick-location-btn">
                      从地图选择
                    </button>
                  </div>
                  
                  <div class="point-actions">
                    <button @click="locatePoint(point)" class="locate-btn">
                      <span class="icon">🔍</span> 定位
                    </button>
                    <button @click="removePoint(deviceId, index)" class="remove-point-btn">
                      <span class="icon">🗑️</span> 删除
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    
    <CoordinatePicker 
      v-if="isDrawing || activePickingInfo !== null"
      :viewer="viewer"
      :multiplePoints="isDrawing"
      @pick-complete="handleLocationPicked"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, defineProps, defineEmits, watch } from 'vue';
import * as Cesium from 'cesium';
import CoordinatePicker from './CoordinatePicker.vue';

interface TrackPoint {
  Id?: number | string;
  DeviceId: string;
  MarkTime?: string;
  geometry: {
    coordinates: number[];
  };
  [key: string]: any;
}

const props = defineProps<{
  trackData: TrackPoint[];
  viewer: Cesium.Viewer | null;
}>();

const emit = defineEmits<{
  (e: 'update:trackData', trackData: TrackPoint[]): void;
}>();

// 绘制模式状态
const isDrawing = ref(false);
// 当前设备ID（用于绘制模式）
const currentDeviceId = ref<string | null>(null);
// 已展开的轨迹
const expandedTracks = ref<string[]>([]);
// 已展开的点位
const expandedPoints = ref<(string | number)[]>([]);
// 正在选择位置的点信息
const activePickingInfo = ref<{deviceId: string, pointIndex: number} | null>(null);

// 根据设备ID分组轨迹点
const groupedTracks = computed(() => {
  const groups: Record<string, TrackPoint[]> = {};
  
  if (props.trackData) {
    props.trackData.forEach(point => {
      if (!groups[point.DeviceId]) {
        groups[point.DeviceId] = [];
      }
      groups[point.DeviceId].push(point);
    });
    
    // 对每个设备的轨迹点按时间排序
    for (const deviceId in groups) {
      groups[deviceId].sort((a, b) => {
        if (!a.MarkTime || !b.MarkTime) return 0;
        return new Date(a.MarkTime).getTime() - new Date(b.MarkTime).getTime();
      });
    }
  }
  
  return groups;
});

// 添加新轨迹
const addNewTrack = () => {
  // 生成新设备ID
  const deviceId = `device_${Date.now()}`;
  
  // 创建初始点位
  const initialPoint: TrackPoint = {
    Id: Date.now(),
    DeviceId: deviceId,
    MarkTime: new Date().toISOString(),
    geometry: {
      coordinates: [120.0, 30.0, 0] // 默认位置，可以调整
    }
  };
  
  // 添加到数据中
  const newTrackData = [...(props.trackData || []), initialPoint];
  emit('update:trackData', newTrackData);
  
  // 自动展开新添加的轨迹
  expandedTracks.value.push(deviceId);
  expandedPoints.value.push(initialPoint.Id as number);
};

// 切换轨迹展开/折叠
const toggleTrackExpand = (deviceId: string) => {
  const idx = expandedTracks.value.indexOf(deviceId);
  if (idx >= 0) {
    expandedTracks.value.splice(idx, 1);
  } else {
    expandedTracks.value.push(deviceId);
  }
};

// 切换点位展开/折叠
const togglePointExpand = (pointId: string | number) => {
  const idx = expandedPoints.value.indexOf(pointId);
  if (idx >= 0) {
    expandedPoints.value.splice(idx, 1);
  } else {
    expandedPoints.value.push(pointId);
  }
};

// 删除整个轨迹
const removeTrack = (deviceId: string) => {
  // 过滤掉该设备的所有轨迹点
  const newTrackData = props.trackData.filter(point => point.DeviceId !== deviceId);
  emit('update:trackData', newTrackData);
  
  // 更新已展开的轨迹
  const expandedIndex = expandedTracks.value.indexOf(deviceId);
  if (expandedIndex >= 0) {
    expandedTracks.value.splice(expandedIndex, 1);
  }
};

// 添加点位到轨迹
const addPointToTrack = (deviceId: string) => {
  // 创建新点位
  const newPoint: TrackPoint = {
    Id: Date.now(),
    DeviceId: deviceId,
    MarkTime: new Date().toISOString(),
    geometry: {
      coordinates: [120.0, 30.0, 0] // 默认位置，可以调整
    }
  };
  
  // 添加到数据中
  const newTrackData = [...props.trackData, newPoint];
  emit('update:trackData', newTrackData);
  
  // 自动展开新添加的点位
  expandedPoints.value.push(newPoint.Id as number);
};

// 删除点位
const removePoint = (deviceId: string, pointIndex: number) => {
  // 获取设备的所有点位
  const devicePoints = props.trackData.filter(point => point.DeviceId === deviceId);
  
  if (devicePoints.length <= 1) {
    // 如果这是设备的最后一个点位，提示用户
    if (confirm('这是该轨迹的最后一个点位，删除将移除整个轨迹。确定继续？')) {
      removeTrack(deviceId);
    }
    return;
  }
  
  // 获取要删除的点位
  const pointToRemove = devicePoints[pointIndex];
  
  // 创建新的轨迹数据，去除要删除的点位
  const newTrackData = props.trackData.filter(point => 
    !(point.DeviceId === deviceId && point.Id === pointToRemove.Id)
  );
  emit('update:trackData', newTrackData);
  
  // 更新已展开的点位
  if (pointToRemove.Id) {
    const expandedIndex = expandedPoints.value.indexOf(pointToRemove.Id);
    if (expandedIndex >= 0) {
      expandedPoints.value.splice(expandedIndex, 1);
    }
  }
};

// 格式化时间
const formatTime = (timeString: string): string => {
  try {
    const date = new Date(timeString);
    return date.toLocaleString();
  } catch (e) {
    return timeString;
  }
};

// 定位到点位
const locatePoint = (point: TrackPoint) => {
  if (!props.viewer) return;
  
  if (point.geometry && Array.isArray(point.geometry.coordinates) && point.geometry.coordinates.length >= 2) {
    props.viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(
        point.geometry.coordinates[0],
        point.geometry.coordinates[1],
        (point.geometry.coordinates[2] || 0) + 500
      ),
      orientation: {
        heading: 0,
        pitch: -Cesium.Math.PI_OVER_FOUR,
        roll: 0
      }
    });
    
    // 在地图上添加临时标记
    addPointMarker(point);
  }
};

// 添加点位标记到地图
const addPointMarker = (point: TrackPoint) => {
  if (!props.viewer) return;
  
  // 清除之前的标记
  props.viewer.entities.removeAll();
  
  // 添加新标记
  props.viewer.entities.add({
    position: Cesium.Cartesian3.fromDegrees(
      point.geometry.coordinates[0],
      point.geometry.coordinates[1],
      point.geometry.coordinates[2] || 0
    ),
    point: {
      pixelSize: 12,
      color: Cesium.Color.YELLOW,
      outlineColor: Cesium.Color.BLACK,
      outlineWidth: 2
    },
    label: {
      text: `轨迹点 (设备: ${point.DeviceId})`,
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

// 为特定点位选择位置
const pickLocationForPoint = (deviceId: string, pointIndex: number) => {
  activePickingInfo.value = { deviceId, pointIndex };
};

// 处理位置选择完成
const handleLocationPicked = (coordinates: Array<{longitude: number, latitude: number, height: number}>) => {
  if (isDrawing.value && coordinates.length > 0 && currentDeviceId.value) {
    // 绘制模式下，添加多个轨迹点
    const deviceId = currentDeviceId.value;
    const startTime = new Date();
    
    const newPoints: TrackPoint[] = coordinates.map((coord, index) => {
      // 为每个点创建时间，间隔10分钟
      const pointTime = new Date(startTime);
      pointTime.setMinutes(pointTime.getMinutes() + index * 10);
      
      return {
        Id: Date.now() + index,
        DeviceId: deviceId,
        MarkTime: pointTime.toISOString(),
        geometry: {
          coordinates: [coord.longitude, coord.latitude, coord.height]
        }
      };
    });
    
    // 合并到现有数据
    const newTrackData = [...props.trackData, ...newPoints];
    emit('update:trackData', newTrackData);
    
    // 自动展开新添加的轨迹
    if (!expandedTracks.value.includes(deviceId)) {
      expandedTracks.value.push(deviceId);
    }
    
    // 重置绘制模式
    isDrawing.value = false;
    currentDeviceId.value = null;
    
    // 显示轨迹路径
    viewTrackOnMap(deviceId);
    
    return;
  }
  
  if (activePickingInfo.value !== null && coordinates.length > 0) {
    const { deviceId, pointIndex } = activePickingInfo.value;
    const coordinate = coordinates[0];
    
    // 获取设备的所有点位
    const devicePoints = props.trackData.filter(point => point.DeviceId === deviceId);
    
    if (pointIndex >= 0 && pointIndex < devicePoints.length) {
      const pointToUpdate = devicePoints[pointIndex];
      
      // 创建新的轨迹数据
      const newTrackData = props.trackData.map(point => {
        if (point.DeviceId === deviceId && point.Id === pointToUpdate.Id) {
          return {
            ...point,
            geometry: {
              ...point.geometry,
              coordinates: [coordinate.longitude, coordinate.latitude, coordinate.height]
            }
          };
        }
        return point;
      });
      
      emit('update:trackData', newTrackData);
      
      // 定位到新位置
      locatePoint(newTrackData.find(p => p.Id === pointToUpdate.Id) as TrackPoint);
    }
    
    // 重置选择状态
    activePickingInfo.value = null;
  }
};

// 开始绘制模式
const startDrawingMode = () => {
  // 生成新设备ID
  currentDeviceId.value = `device_${Date.now()}`;
  isDrawing.value = true;
  
  // 提示用户
  if (props.viewer) {
    props.viewer.entities.removeAll();
  }
};

// 停止绘制模式
const stopDrawingMode = () => {
  isDrawing.value = false;
};

// 在地图上显示轨迹
const viewTrackOnMap = (deviceId: string) => {
  if (!props.viewer) return;
  
  // 清除当前实体
  props.viewer.entities.removeAll();
  
  // 获取设备的所有点位
  const devicePoints = props.trackData.filter(point => point.DeviceId === deviceId);
  
  if (devicePoints.length === 0) return;
  
  // 按时间排序点位
  devicePoints.sort((a, b) => {
    if (!a.MarkTime || !b.MarkTime) return 0;
    return new Date(a.MarkTime).getTime() - new Date(b.MarkTime).getTime();
  });
  
  // 创建点位坐标数组
  const positions = devicePoints.map(point => 
    Cesium.Cartesian3.fromDegrees(
      point.geometry.coordinates[0],
      point.geometry.coordinates[1],
      point.geometry.coordinates[2] || 0
    )
  );
  
  // 添加路径实体
  props.viewer.entities.add({
    name: `设备 ${deviceId} 轨迹`,
    polyline: {
      positions: positions,
      width: 3,
      material: new Cesium.PolylineGlowMaterialProperty({
        glowPower: 0.2,
        color: Cesium.Color.YELLOW
      })
    }
  });
  
  // 添加点位标记
  devicePoints.forEach((point, index) => {
    props.viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(
        point.geometry.coordinates[0],
        point.geometry.coordinates[1],
        point.geometry.coordinates[2] || 0
      ),
      point: {
        pixelSize: 8,
        color: index === 0 ? Cesium.Color.GREEN : 
               (index === devicePoints.length - 1 ? Cesium.Color.RED : Cesium.Color.YELLOW),
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 2
      },
      label: {
        text: `点 ${index + 1}${point.MarkTime ? `\n${formatTime(point.MarkTime)}` : ''}`,
        font: '10px sans-serif',
        fillColor: Cesium.Color.WHITE,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        outlineWidth: 2,
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        pixelOffset: new Cesium.Cartesian2(0, -8),
        showBackground: true,
        backgroundColor: new Cesium.Color(0.1, 0.1, 0.1, 0.7)
      }
    });
  });
  
  // 计算包围盒并缩放到轨迹范围
  const boundingSphere = Cesium.BoundingSphere.fromPoints(positions);
  props.viewer.camera.flyToBoundingSphere(boundingSphere, {
    duration: 1.5,
    offset: new Cesium.HeadingPitchRange(0, -0.5, boundingSphere.radius * 2)
  });
};
</script>

<style scoped>
.track-config-form {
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

.header-actions {
  display: flex;
  gap: 10px;
}

.add-btn, .draw-btn, .stop-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
}

.add-btn {
  background-color: #4CAF50;
  color: white;
}

.add-btn:hover {
  background-color: #45a049;
}

.draw-btn {
  background-color: #2196F3;
  color: white;
}

.draw-btn:hover {
  background-color: #0b7dda;
}

.stop-btn {
  background-color: #F44336;
  color: white;
}

.stop-btn:hover {
  background-color: #d32f2f;
}

.drawing-instructions {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 15px;
  background-color: #fff3cd;
  border-radius: 4px;
  margin-bottom: 15px;
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0% { opacity: 0.7; }
  50% { opacity: 1; }
  100% { opacity: 0.7; }
}

.instruction-icon {
  font-size: 24px;
}

.instruction-text strong {
  display: block;
  margin-bottom: 5px;
}

.instruction-text p {
  margin: 0;
  font-size: 13px;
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

.track-list {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.track-group {
  border: 1px solid #eee;
  border-radius: 4px;
  overflow: hidden;
}

.track-header {
  display: flex;
  align-items: center;
  padding: 12px 15px;
  background-color: #f8f9fa;
  cursor: pointer;
}

.track-title {
  flex: 1;
  font-weight: 500;
  color: #333;
}

.track-info {
  margin-right: 10px;
  color: #666;
  font-size: 13px;
}

.toggle-icon {
  font-size: 12px;
  color: #888;
}

.track-body {
  padding: 15px;
  border-top: 1px solid #eee;
}

.track-controls {
  display: flex;
  gap: 10px;
  margin-bottom: 15px;
}

.view-btn, .add-point-btn, .remove-btn,
.locate-btn, .remove-point-btn, .pick-location-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
}

.view-btn {
  background-color: #e8f5e9;
  color: #2e7d32;
}

.view-btn:hover {
  background-color: #c8e6c9;
}

.add-point-btn {
  background-color: #e3f2fd;
  color: #1976d2;
}

.add-point-btn:hover {
  background-color: #bbdefb;
}

.remove-btn, .remove-point-btn {
  background-color: #ffebee;
  color: #c62828;
}

.remove-btn:hover, .remove-point-btn:hover {
  background-color: #ffcdd2;
}

.track-points {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.track-point {
  border: 1px solid #eee;
  border-radius: 4px;
  overflow: hidden;
}

.point-header {
  display: flex;
  align-items: center;
  padding: 10px 12px;
  background-color: #f5f5f5;
  cursor: pointer;
}

.point-title {
  flex: 1;
  font-weight: 500;
  color: #444;
  font-size: 13px;
}

.point-time {
  margin-right: 10px;
  color: #777;
  font-size: 12px;
}

.point-body {
  padding: 12px;
  border-top: 1px solid #eee;
}

.point-form .form-group {
  margin-bottom: 12px;
}

label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  color: #555;
}

input[type="text"],
input[type="number"],
input[type="datetime-local"] {
  width: 100%;
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 13px;
}

.location-inputs {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 10px;
  margin-bottom: 8px;
}

.input-group label {
  font-size: 12px;
}

.pick-location-btn {
  background-color: #2196F3;
  color: white;
  padding: 4px 8px;
  font-size: 12px;
}

.pick-location-btn:hover {
  background-color: #0b7dda;
}

.point-actions {
  display: flex;
  gap: 10px;
  margin-top: 12px;
}

.locate-btn {
  background-color: #e3f2fd;
  color: #1976d2;
}

.locate-btn:hover {
  background-color: #bbdefb;
}

.icon {
  font-size: 14px;
}
</style> 