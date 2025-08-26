<template>
  <div class="track-controls" v-if="enabled">
    <div class="controls-title">轨迹跟踪</div>
    <div class="device-selector">
      <select v-model="selectedDeviceId">
        <option v-for="deviceId in deviceIds" :key="deviceId" :value="deviceId">
          {{ deviceId }}
        </option>
      </select>
    </div>
    <div class="controls-row">
      <button @click="startPlayback" :disabled="isPlaying" class="action-button">
        <span class="icon">▶</span> 播放
      </button>
      <button @click="pausePlayback" :disabled="!isPlaying" class="action-button">
        <span class="icon">⏸</span> 暂停
      </button>
      <button @click="resetPlayback" class="action-button">
        <span class="icon">⟲</span> 重置
      </button>
    </div>
    <div class="controls-row">
      <span>速度：</span>
      <input type="range" min="1" max="10" step="1" v-model="playbackSpeed">
      <span>{{playbackSpeed}}x</span>
    </div>
    <div class="controls-row">
      <label><input type="checkbox" v-model="followEntity">跟随视角</label>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, computed } from 'vue';
import * as Cesium from 'cesium';

const props = defineProps<{
  viewer: Cesium.Viewer | null,
  data: any[] | undefined,
  enabled: boolean
}>();

const emit = defineEmits(['trackClick', 'trackEntityClick']);

// 控制状态
const isPlaying = ref(false);
const playbackSpeed = ref(1);
const followEntity = ref(true);

// 轨迹相关变量
const trackEntities = ref<Record<string, Cesium.Entity | null>>({});
const trackPositionProperties = ref<Record<string, Cesium.SampledPositionProperty | null>>({});
const selectedDeviceId = ref<string>('');
const deviceIds = ref<string[]>([]);
// 存储各设备的时间范围
const deviceTimeRanges = ref<Record<string, { start: Cesium.JulianDate, stop: Cesium.JulianDate }>>({});

// 当前选中的实体
const currentTrackEntity = computed(() => {
  return selectedDeviceId.value ? trackEntities.value[selectedDeviceId.value] : null;
});

// 获取当前viewer实例的安全访问方法
const getViewer = () => {
  return props.viewer;
};

// 安全地设置时钟相关属性
const setClockProperties = (
  startTime?: Cesium.JulianDate, 
  stopTime?: Cesium.JulianDate, 
  currentTime?: Cesium.JulianDate,
  shouldAnimate?: boolean,
  multiplier?: number
) => {
  const viewer = getViewer();
  if (!viewer) return;

  if (startTime) {
    Cesium.JulianDate.clone(startTime, viewer.clock.startTime);
  }
  
  if (stopTime) {
    Cesium.JulianDate.clone(stopTime, viewer.clock.stopTime);
  }
  
  if (currentTime) {
    Cesium.JulianDate.clone(currentTime, viewer.clock.currentTime);
  }
  
  if (shouldAnimate !== undefined) {
    viewer.clock.shouldAnimate = shouldAnimate;
  }
  
  if (multiplier !== undefined && !isNaN(multiplier)) {
    viewer.clock.multiplier = multiplier;
  }
};

// 安全地设置跟踪实体
const setTrackedEntity = (entity?: Cesium.Entity) => {
  const viewer = getViewer();
  if (!viewer) return;
  
  viewer.trackedEntity = entity;
};

// 安全地飞到指定实体
const flyToEntity = (entity: Cesium.Entity) => {
  const viewer = getViewer();
  if (!viewer) return;
  
  viewer.flyTo(entity);
};

// 安全地设置时间线范围
const setTimelineRange = (start: Cesium.JulianDate, stop: Cesium.JulianDate) => {
  const viewer = getViewer();
  if (!viewer) return;
  
  viewer.timeline.zoomTo(start, stop);
};

// 获取设备ID列表
const getDeviceIds = (data: any[] | undefined) => {
  if (!data || data.length === 0) return [];
  
  // 提取不同的设备ID
  const ids = Array.from(new Set(data.map(item => item.DeviceId)));
  return ids;
};

// 按设备ID分组数据
const groupDataByDevice = (data: any[] | undefined) => {
  if (!data || data.length === 0) return {};
  
  const result: Record<string, any[]> = {};
  
  data.forEach(item => {
    const deviceId = item.DeviceId;
    if (!result[deviceId]) {
      result[deviceId] = [];
    }
    result[deviceId].push(item);
  });
  
  return result;
};

// 转换轨迹数据为标准格式
const convertTrackData = (data: any[]) => {
  return data.map(point => {
    if (point.geometry && point.geometry.coordinates) {
      return {
        x: point.geometry.coordinates[0],
        y: point.geometry.coordinates[1],
        z: point.geometry.coordinates[2] || 0,
        t: point.MarkTime || new Date().toISOString(),
        originalData: point  // 保存原始数据
      };
    }
    
    return {
      x: point.x || 0,
      y: point.y || 0,
      z: point.z || 0,
      t: point.t || new Date().toISOString(),
      originalData: point  // 保存原始数据
    };
  });
};

// 初始化轨迹
const initializeTrack = () => {
  const viewer = getViewer();
  if (!viewer || !props.data || !props.enabled || props.data.length === 0) return;
  
  // 清除现有实体
  cleanupResources();
  
  // 获取设备ID列表
  deviceIds.value = getDeviceIds(props.data);
  if (deviceIds.value.length > 0) {
    selectedDeviceId.value = deviceIds.value[0];
  }
  
  // 按设备ID分组数据
  const groupedData = groupDataByDevice(props.data);
  
  // 所有轨迹的时间范围
  let globalStartTime: Cesium.JulianDate | null = null;
  let globalStopTime: Cesium.JulianDate | null = null;
  
  // 为每个设备创建轨迹
  for (const deviceId in groupedData) {
    const deviceData = groupedData[deviceId];
    
    // 转换数据
    const trackData = convertTrackData(deviceData);
    
    // 设置时间范围
    const startTime = Cesium.JulianDate.fromIso8601(trackData[0].t);
    const stopTime = Cesium.JulianDate.fromIso8601(trackData[trackData.length-1].t);
    
    // 保存每个设备的时间范围
    deviceTimeRanges.value[deviceId] = {
      start: startTime.clone(),
      stop: stopTime.clone()
    };
    
    // 更新全局时间范围
    if (!globalStartTime || Cesium.JulianDate.lessThan(startTime, globalStartTime)) {
      globalStartTime = startTime;
    }
    if (!globalStopTime || Cesium.JulianDate.greaterThan(stopTime, globalStopTime)) {
      globalStopTime = stopTime;
    }
    
    // 创建位置采样属性
    const positionProperty = new Cesium.SampledPositionProperty();
    trackPositionProperties.value[deviceId] = positionProperty;
    
    // 生成日期时间数组和位置数组
    const times: Cesium.JulianDate[] = [];
    const positions: Cesium.Cartesian3[] = [];
    
    trackData.forEach(p => {
      const time = Cesium.JulianDate.fromIso8601(p.t);
      times.push(time);
      
      const position = Cesium.Cartesian3.fromDegrees(p.x, p.y, p.z);
      positions.push(position);
    });
    
    // 添加位置和时间数据
    positionProperty.addSamples(times, positions);
    
    // 添加轨迹线，颜色根据设备ID变化
    const deviceIndex = deviceIds.value.indexOf(deviceId);
    const lineColor = deviceIndex === 0 ? Cesium.Color.RED : Cesium.Color.BLUE;
    
    // 创建轨迹线实体
    const trackLine = viewer.entities.add({
      polyline: {
        positions: positions,
        width: 3,
        material: lineColor,
        clampToGround: false
      },
      properties: {
        deviceId: deviceId,
        type: 'trackLine'
      }
    });
    
    // 添加途经点
    const trackPoints = [];
    for (let i = 0; i < positions.length; ++i) {
      const trackPoint = viewer.entities.add({
        position: positions[i],
        point: {
          pixelSize: 8,
          color: Cesium.Color.YELLOW.withAlpha(0.8),  // 改为黄色实心点
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 1
        },
        // 保存轨迹点原始数据
        properties: {
          trackPointData: trackData[i].originalData,
          deviceId: deviceId,
          type: 'trackPoint'
        }
      });
      trackPoints.push(trackPoint);
    }
    
    // 创建无人机实体，初始时隐藏
    const entity = viewer.entities.add({
      position: positionProperty,
      orientation: new Cesium.VelocityOrientationProperty(positionProperty),
      model: {
        uri: '/model/glb/UAV.glb',
        minimumPixelSize: 50,
        maximumScale: 20000,
        scale: 2.0,
        silhouetteColor: deviceIndex === 0 ? Cesium.Color.RED : Cesium.Color.BLUE,
        silhouetteSize: 0.0
      },
      path: {
        resolution: 0.01,
        material: new Cesium.PolylineGlowMaterialProperty({
          glowPower: 0.2,
          color: deviceIndex === 0 ? Cesium.Color.RED.withAlpha(0.7) : Cesium.Color.BLUE.withAlpha(0.7)
        }),
        width: 10,
        leadTime: 2,
        trailTime: 0.1,
        show: new Cesium.ConstantProperty(false) // 初始时隐藏路径
      },
      trackingReferenceFrame: Cesium.TrackingReferenceFrame.VELOCITY,
      // 添加设备ID等信息
      properties: {
        deviceId: deviceId,
        trackData: deviceData[0] || {},
        isActive: false,
        type: 'uavEntity'
      },
      show: false // 初始时隐藏无人机
    });
    
    // 保存实体和相关对象
    trackEntities.value[deviceId] = entity;
    
    // 存储轨迹线和轨迹点，便于后续控制
    if (entity.properties) {
      entity.properties.trackLine = trackLine;
      entity.properties.trackPoints = trackPoints;
    }
  }
  
  // 设置viewer时钟
  if (globalStartTime && globalStopTime) {
    setClockProperties(
      globalStartTime, 
      globalStopTime, 
      globalStartTime,
      false,
      Number(playbackSpeed.value)
    );
    
    // 启用时间线
    setTimelineRange(globalStartTime, globalStopTime);
    
    // 添加时钟事件监听
    setupClockEventListener();
  }
  
  // 设置点击事件
  setupClickHandler();
  
  // 飞到第一个轨迹
  const entity = trackEntities.value[selectedDeviceId.value];
  if (entity) {
    flyToEntity(entity);
  }
  
  // 初始化完成后，只显示当前选择的设备的轨迹
  showOnlySelectedDeviceEntities(selectedDeviceId.value);
};

// 设置点击事件处理
const setupClickHandler = () => {
  const viewer = getViewer();
  if (!viewer) return;
  
  // 创建点击事件处理器
  const handler = new Cesium.ScreenSpaceEventHandler(viewer.canvas);
  
  // 监听左键点击
  handler.setInputAction((click: { position: Cesium.Cartesian2 }) => {
    const pickedFeature = viewer.scene.pick(click.position);
    
    if (Cesium.defined(pickedFeature) && pickedFeature.id && pickedFeature.id.properties) {
      // 获取点击的实体类型
      const entityType = pickedFeature.id.properties.type?.getValue();
      
      // 处理轨迹点点击
      if (entityType === 'trackPoint') {
        const trackPointData = pickedFeature.id.properties.trackPointData;
        if (trackPointData) {
          // 获取点击位置的3D坐标
          const cartesian = viewer.scene.pickPosition(click.position);
          if (cartesian) {
            // 向父组件发送事件
            emit('trackClick', trackPointData.getValue(), cartesian);
          }
        }
      }
      
      // 处理无人机实体点击
      if (entityType === 'uavEntity') {
        for (const deviceId in trackEntities.value) {
          if (pickedFeature.id === trackEntities.value[deviceId]) {
            const entity = trackEntities.value[deviceId];
            const deviceIdValue = entity?.properties?.deviceId;
            const trackData = entity?.properties?.trackData;
            
            if (deviceIdValue && trackData) {
              // 获取当前无人机的位置
              const entityPosition = entity?.position?.getValue(viewer.clock.currentTime);
              if (entityPosition) {
                // 发送无人机点击事件
                emit('trackEntityClick', trackData.getValue(), deviceIdValue.getValue(), entityPosition);
                // 切换到点击的无人机
                selectedDeviceId.value = deviceIdValue.getValue();
              }
            }
          }
        }
      }
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
  
  // 在组件卸载时移除事件处理器
  onUnmounted(() => {
    handler.destroy();
  });
};

// 设置时钟事件监听器
const setupClockEventListener = () => {
  const viewer = getViewer();
  if (!viewer) return;
  
  // 监听时钟滴答事件
  const removeListener = viewer.clock.onTick.addEventListener((clock) => {
    if (!isPlaying.value) return;
    
    // 获取当前选中设备的时间范围
    const deviceId = selectedDeviceId.value;
    if (!deviceId) return;
    
    const timeRange = deviceTimeRanges.value[deviceId];
    if (!timeRange) return;
    
    // 检查是否已经到达轨迹结束时间
    if (Cesium.JulianDate.greaterThanOrEquals(clock.currentTime, timeRange.stop)) {
      // 自动暂停播放
      pausePlayback();
    }
  });
  
  // 组件卸载时移除监听器
  onUnmounted(() => {
    removeListener();
  });
};

// 播放控制
const startPlayback = () => {
  if (!selectedDeviceId.value) return;
  
  const deviceId = selectedDeviceId.value;
  const entity = trackEntities.value[deviceId];
  const timeRange = deviceTimeRanges.value[deviceId];
  
  if (!entity || !timeRange) return;
  
  const viewer = getViewer();
  if (!viewer) return;
  
  // 获取当前时间
  const currentTime = viewer.clock.currentTime;
  
  // 判断是否已经结束，如果已结束则重置到开始时间
  let startingTime = currentTime;
  if (Cesium.JulianDate.greaterThanOrEquals(currentTime, timeRange.stop)) {
    startingTime = timeRange.start.clone();
  }
  
  // 隐藏所有设备的轨迹相关实体，只显示选中的
  // 获取所有实体
  const entities = viewer.entities.values;
  for (let i = 0; i < entities.length; i++) {
    const entity = entities[i];
    if (entity.properties && entity.properties.deviceId) {
      const entityDeviceId = entity.properties.deviceId.getValue();
      const entityType = entity.properties.type?.getValue();
      
      // 根据实体类型和设备ID设置可见性
      if (entityDeviceId === deviceId) {
        // 当前选中设备的实体
        if (entityType === 'uavEntity') {
          // 显示无人机
          entity.show = true;
          // 显示轨迹路径
          if (entity.path) {
            entity.path.show = new Cesium.ConstantProperty(true);
          }
        } else if (entityType === 'trackLine' || entityType === 'trackPoint') {
          // 显示轨迹线和轨迹点
          entity.show = true;
        }
      } else {
        // 其他设备的实体
        if (entityType === 'uavEntity') {
          // 隐藏无人机
          entity.show = false;
          // 隐藏轨迹路径
          if (entity.path) {
            entity.path.show = new Cesium.ConstantProperty(false);
          }
        } else if (entityType === 'trackLine' || entityType === 'trackPoint') {
          // 隐藏轨迹线和轨迹点
          entity.show = false;
        }
      }
    }
  }
  
  // 更新时钟设置为当前设备的时间范围
  const startTime = timeRange.start;
  const stopTime = timeRange.stop;
  
  // 设置时钟并启动
  setClockProperties(startTime, stopTime, startingTime, true);
  
  // 标记为正在播放
  isPlaying.value = true;
  
  // 如果开启了跟随，则跟随当前实体
  if (followEntity.value) {
    setTrackedEntity(entity);
  }
  
  // 更新时间线
  setTimelineRange(startTime, stopTime);
};

const pausePlayback = () => {
  const viewer = getViewer();
  if (!viewer) return;
  
  // 仅停止时钟
  setClockProperties(undefined, undefined, undefined, false);
  isPlaying.value = false;
  
  // 只隐藏路径，保留无人机模型显示
  if (selectedDeviceId.value) {
    const entity = trackEntities.value[selectedDeviceId.value];
    if (entity && entity.path) {
      entity.path.show = new Cesium.ConstantProperty(false);
    }
  }
};

const resetPlayback = () => {
  if (!selectedDeviceId.value) return;
  
  const deviceId = selectedDeviceId.value;
  const entity = trackEntities.value[deviceId];
  const timeRange = deviceTimeRanges.value[deviceId];
  
  if (!entity || !timeRange) return;
  
  // 重置为该设备的开始时间并停止时钟
  setClockProperties(timeRange.start, timeRange.stop, timeRange.start, false);
  
  // 暂停播放
  pausePlayback();
  
  // 确保当前设备可见并在正确位置
  showOnlySelectedDeviceEntities(deviceId);
  
  // 飞到该实体
  flyToEntity(entity);
};

// 监听播放速度变化
watch(playbackSpeed, (newSpeed) => {
  const multiplier = Number(newSpeed);
  if (!isNaN(multiplier)) {
    setClockProperties(undefined, undefined, undefined, undefined, multiplier);
  }
});

// 监听跟随模式变化
watch(followEntity, (newValue) => {
  const viewer = getViewer();
  if (!viewer || !currentTrackEntity.value) return;
  
  if (newValue && isPlaying.value) {
    setTrackedEntity(currentTrackEntity.value);
  } else {
    setTrackedEntity(undefined);
  }
});

// 监听选中设备变化
watch(selectedDeviceId, (newDeviceId) => {
  if (!newDeviceId) return;
  
  // 如果当前处于播放状态，则暂停之前的播放
  if (isPlaying.value) {
    pausePlayback();
  }
  
  // 控制所有实体的可见性
  const viewer = getViewer();
  if (viewer) {
    // 获取所有实体
    const entities = viewer.entities.values;
    for (let i = 0; i < entities.length; i++) {
      const entity = entities[i];
      if (entity.properties && entity.properties.deviceId) {
        const entityDeviceId = entity.properties.deviceId.getValue();
        const entityType = entity.properties.type?.getValue();
        
        // 根据实体类型和设备ID设置可见性
        if (entityDeviceId === newDeviceId) {
          // 当前选中设备的实体
          if (entityType === 'uavEntity') {
            // 显示当前设备的无人机
            entity.show = true;
            // 隐藏路径
            if (entity.path) {
              entity.path.show = new Cesium.ConstantProperty(false);
            }
          } else if (entityType === 'trackLine' || entityType === 'trackPoint') {
            // 显示轨迹线和轨迹点
            entity.show = true;
          }
        } else {
          // 其他设备的实体全部隐藏
          entity.show = false;
          // 隐藏轨迹路径
          if (entityType === 'uavEntity' && entity.path) {
            entity.path.show = new Cesium.ConstantProperty(false);
          }
        }
      }
    }
  }
  
  // 标记新设备的轨迹线
  for (const id in trackEntities.value) {
    const entity = trackEntities.value[id];
    if (!entity || !entity.properties) continue;
    
    const trackLine = entity.properties.trackLine;
    if (trackLine) {
      // 为当前选中设备的轨迹线增加高亮效果
      if (id === newDeviceId) {
        trackLine.polyline.width = 5; // 增加宽度
      } else {
        trackLine.polyline.width = 2; // 减小宽度
      }
    }
  }
  
  // 更新时间线范围到新选择的设备
  const timeRange = deviceTimeRanges.value[newDeviceId];
  if (timeRange) {
    setTimelineRange(timeRange.start, timeRange.stop);
    // 重置当前时间到该设备轨迹的起始时间
    setClockProperties(undefined, undefined, timeRange.start);
  }
  
  // 飞到选中的实体
  const entity = trackEntities.value[newDeviceId];
  if (entity) {
    flyToEntity(entity);
  }
});

// 清理资源
const cleanupResources = () => {
  const viewer = getViewer();
  if (!viewer) return;
  
  // 停止播放
  pausePlayback();
  
  // 清除轨迹实体
  for (const deviceId in trackEntities.value) {
    const entity = trackEntities.value[deviceId];
    if (entity) {
      try {
        // 移除无人机实体
        viewer.entities.remove(entity);
        
        // 移除轨迹线
        const trackLine = entity.properties?.trackLine;
        if (trackLine) {
          viewer.entities.remove(trackLine);
        }
        
        // 移除轨迹点
        const trackPoints = entity.properties?.trackPoints;
        if (trackPoints && Array.isArray(trackPoints)) {
          trackPoints.forEach(point => {
            if (point) viewer.entities.remove(point);
          });
        }
      } catch (e) {
        console.error("移除实体时出错:", e);
      }
    }
  }
  
  // 重置轨迹相关变量
  trackEntities.value = {};
  trackPositionProperties.value = {};
  deviceIds.value = [];
  selectedDeviceId.value = '';
  deviceTimeRanges.value = {};
  isPlaying.value = false;
};

// 监听属性变化，重新初始化轨迹
watch(() => props.data, initializeTrack, { deep: true });
watch(() => props.enabled, (newValue) => {
  if (newValue) {
    initializeTrack();
  } else {
    // 如果禁用了轨迹，清理资源
    cleanupResources();
  }
});

// 组件挂载时初始化轨迹
onMounted(initializeTrack);

// 组件卸载时清理资源
onUnmounted(() => {
  cleanupResources();
});

// 只显示选中设备的所有实体
const showOnlySelectedDeviceEntities = (deviceId: string) => {
  const viewer = getViewer();
  if (!viewer) return;
  
  // 获取所有实体
  const entities = viewer.entities.values;
  for (let i = 0; i < entities.length; i++) {
    const entity = entities[i];
    if (entity.properties && entity.properties.deviceId) {
      const entityDeviceId = entity.properties.deviceId.getValue();
      const entityType = entity.properties.type?.getValue();
      
      // 根据实体类型和设备ID设置可见性
      if (entityType === 'trackLine' || entityType === 'trackPoint') {
        // 只显示当前选中设备的轨迹线和轨迹点
        entity.show = (entityDeviceId === deviceId);
      } else if (entityType === 'uavEntity') {
        // 无人机实体处理
        if (entityDeviceId === deviceId) {
          // 当前选中的无人机显示
          entity.show = true;
          // 路径初始隐藏
          if (entity.path) {
            entity.path.show = new Cesium.ConstantProperty(false);
          }
        } else {
          // 其他无人机隐藏
          entity.show = false;
        }
      }
    }
  }
  
  // 重置时间到选中设备轨迹的起始时间
  const timeRange = deviceTimeRanges.value[deviceId];
  if (timeRange) {
    setClockProperties(undefined, undefined, timeRange.start, false);
  }
};
</script>

<style scoped>
.track-controls {
  position: absolute;
  top: 60px;
  left: 10px;
  background: rgba(38, 38, 38, 0.95);
  padding: 10px;
  border-radius: 4px;
  color: white;
  width: 200px;
  font-family: sans-serif;
  z-index: 999;
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.5);
}

.controls-title {
  font-weight: bold;
  margin-bottom: 10px;
  text-align: center;
  font-size: 14px;
}

.device-selector {
  margin-bottom: 10px;
}

.device-selector select {
  width: 100%;
  padding: 5px;
  border-radius: 3px;
  background-color: #333;
  color: white;
  border: 1px solid #555;
}

.controls-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 12px;
}

.action-button {
  padding: 4px 8px;
  border: none;
  background-color: #3498db;
  color: white;
  border-radius: 3px;
  cursor: pointer;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.2s;
}

.action-button:hover {
  background-color: #2980b9;
}

.action-button:disabled {
  background-color: #cccccc;
  cursor: not-allowed;
}

.action-button .icon {
  margin-right: 4px;
  font-size: 10px;
}

.controls-row input[type="range"] {
  width: 100px;
}

.controls-row input[type="checkbox"] {
  margin-right: 5px;
}
</style> 