<template>
  <div class="area-layer">
    <!-- 区域图层控制UI可以在这里添加 -->
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue';
import * as Cesium from 'cesium';

const props = defineProps<{
  viewer: Cesium.Viewer | null;
  data?: any[];
}>();

const emit = defineEmits(['areaClick']);

// 存储区域实体的引用
let areaEntities: Cesium.Entity[] = [];

// 加载区域数据
const loadAreas = () => {
  if (!props.viewer || !props.data) return;
  
  // 清除现有区域
  removeAreas();
  
  // 加载每个区域
  props.data.forEach(area => {
    if (!area.geometry || area.geometry.type !== 'Polygon') return;
    
    const positions: Cesium.Cartesian3[] = [];
    
    // 处理多边形坐标
    if (Array.isArray(area.geometry.coordinates) && area.geometry.coordinates.length > 0) {
      const outerRing = area.geometry.coordinates[0];
      
      outerRing.forEach((coord: number[]) => {
        if (Array.isArray(coord) && coord.length >= 2) {
          positions.push(Cesium.Cartesian3.fromDegrees(coord[0], coord[1]));
        }
      });
    }
    
    if (positions.length >= 3) {
      // 创建区域实体
      const areaEntity = props.viewer.entities.add({
        name: area.name || `区域 ${area.id}`,
        polygon: {
          hierarchy: new Cesium.PolygonHierarchy(positions),
          material: new Cesium.ColorMaterialProperty(
            Cesium.Color.fromAlpha(Cesium.Color.ROYALBLUE, 0.5)
          ),
          outline: true,
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2
        },
        properties: {
          areaId: area.id,
          areaData: area
        }
      });
      
      areaEntities.push(areaEntity);
    }
  });
};

// 移除所有区域实体
const removeAreas = () => {
  if (!props.viewer) return;
  
  areaEntities.forEach(entity => {
    props.viewer?.entities.remove(entity);
  });
  
  areaEntities = [];
};

// 添加点击事件
const addClickHandler = () => {
  if (!props.viewer) return;
  
  const handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  
  handler.setInputAction((click: any) => {
    const pickedObject = props.viewer?.scene.pick(click.position);
    
    if (Cesium.defined(pickedObject) && pickedObject.id && pickedObject.id.properties) {
      const areaId = pickedObject.id.properties.areaId;
      const areaData = pickedObject.id.properties.areaData;
      
      if (areaId && areaData) {
        emit('areaClick', areaData);
      }
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
  
  return handler;
};

// 初始化点击处理器
let clickHandler: Cesium.ScreenSpaceEventHandler | null = null;

// 监听数据变化重新加载
watch(() => props.data, () => {
  loadAreas();
}, { deep: true });

// 组件挂载
onMounted(() => {
  loadAreas();
  clickHandler = addClickHandler();
});

// 组件卸载
onUnmounted(() => {
  removeAreas();
  clickHandler?.destroy();
});
</script>

<style scoped>
.area-layer {
  /* 区域图层组件样式 */
}
</style> 