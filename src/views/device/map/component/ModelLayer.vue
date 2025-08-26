<template>
  <div class="model-controls" v-if="enabled && modelList.length > 0">
    <div class="controls-title">3D模型图层</div>

    <!-- 模型选择器 -->
    <div class="model-selector">
      <select v-model="selectedModelId" @change="handleModelChange">
        <option v-for="model in modelList" :key="model.id" :value="model.id">
          {{ model.name }}
        </option>
      </select>
    </div>

    <!-- 模型信息显示 -->
    <div class="model-info" v-if="selectedModel">
      <div class="info-item">
        <span class="label">类型:</span>
        <span class="value">{{ getModelTypeName(selectedModel.type) }}</span>
      </div>
      <div class="info-item">
        <span class="label">文件:</span>
        <span class="value">{{ getFileName(selectedModel.url) }}</span>
      </div>
      <div class="info-item">
        <span class="label">当前高度:</span>
        <span class="value">{{ modelHeight }}米</span>
      </div>
    </div>

    <!-- 高度控制 -->
    <div class="height-control" v-if="selectedModel && canAdjustHeight(selectedModel.type)">
      <div class="control-label">高度调整:</div>
      <div class="slider-container">
        <input type="range" min="-100" max="100" step="1" v-model.number="modelHeight" @change="onHeightChange">
      </div>
      <div class="number-input">
        <input type="number" size="5" v-model.number="modelHeight" @change="onHeightChange">
      </div>
    </div>

    <!-- 可见性控制 -->
    <div class="visibility-control">
      <label>
        <input type="checkbox" v-model="modelVisible" @change="toggleVisibility">
        显示模型
      </label>
    </div>

    <!-- 控制按钮 -->
    <div class="model-actions">
      <button @click="zoomToModel" class="action-button">
        <span class="icon">🔍</span> 定位
      </button>
      <button @click="resetHeight" class="action-button" :disabled="!canAdjustHeight(selectedModel?.type)">
        <span class="icon">⟲</span> 重置
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, defineProps, defineEmits } from 'vue';
import * as Cesium from 'cesium';
import type { ModelInfo } from '/@/types/mapConfig';

const props = defineProps<{
  viewer: Cesium.Viewer | null;
  modelData?: ModelInfo[];
  enabled: boolean;
}>();

const emit = defineEmits(['zoomToModel', 'modelHeightChange', 'modelVisibilityChange']);

// 状态变量
const modelHeight = ref(0);
const modelVisible = ref(true);
const selectedModelId = ref('');
const modelEntities = ref<Record<string, any>>({});

// 计算属性
const modelList = computed(() => {
  return props.modelData || [];
});

const selectedModel = computed(() => {
  if (!selectedModelId.value || !props.modelData) return null;
  return props.modelData.find(model => model.id === selectedModelId.value) || null;
});

// 处理模型类型显示名称
const getModelTypeName = (type: string): string => {
  const typeMap: Record<string, string> = {
    'glb': 'GLB模型',
    'tileset': '3D Tiles',
    'pointcloud': '点云数据',
    'b3dm': 'B3DM模型'
  };
  return typeMap[type] || type;
};

// 获取文件名
const getFileName = (url: string): string => {
  return url.split('/').pop() || url;
};

// 判断模型类型是否可以调整高度
const canAdjustHeight = (type?: string): boolean => {
  if (!type) return false;
  // tileset 和 pointcloud 可以调整高度
  return ['tileset', 'pointcloud'].includes(type);
};

// 模型选择变更
const handleModelChange = () => {
  if (!selectedModel.value) return;
  
  // 更新高度值
  modelHeight.value = selectedModel.value.initialHeight || 0;
  // 更新可见性
  modelVisible.value = selectedModel.value.visible !== false;
  
  // 缩放到选中的模型
  zoomToModel();
  
  // 更新模型显示状态
  updateModelVisibility();
};

// 监听高度变化
watch(modelHeight, (newHeight) => {
  // 确保newHeight是数值类型
  const heightValue = Number(newHeight);
  if (!isNaN(heightValue) && selectedModel.value) {
    updateModelHeight(selectedModel.value.id, heightValue);
    // 触发事件通知父组件高度变化
    emit('modelHeightChange', selectedModel.value.id, heightValue);
  }
});

// 加载3D模型
const loadModels = async () => {
  // 清除现有模型
  removeAllModels();

  // 检查配置中是否有模型数据
  if (!props.modelData || !props.viewer || !props.enabled) {
    return;
  }

  // 加载每个模型
  for (const model of props.modelData) {
    await loadSingleModel(model);
  }

  // 设置默认选中的模型
  if (props.modelData.length > 0 && !selectedModelId.value) {
    selectedModelId.value = props.modelData[0].id;
    handleModelChange();
  }
};

// 加载单个模型
const loadSingleModel = async (model: ModelInfo) => {
  if (!props.viewer) return;

  let entity: any = null;

  try {
    // 根据模型类型进行不同的加载
    switch (model.type) {
      case 'tileset':
        entity = await loadTilesetModel(model);
        break;
      case 'glb':
        entity = loadGlbModel(model);
        break;
      case 'pointcloud':
        entity = await loadPointCloudModel(model);
        break;
      case 'b3dm':
        entity = await loadB3dmModel(model);
        break;
      default:
        return;
    }

    if (entity) {
      // 存储模型实体引用
      modelEntities.value[model.id] = entity;

      // 设置模型可见性
      updateEntityVisibility(entity, model.visible !== false);
    }
  } catch (error) {
    // 处理加载错误，使用状态变量而不是console.log
    const errorMessage = `模型 ${model.id} (${model.name}) 加载失败`;
    
    // 创建一个替代实体以表示加载失败的模型
    if (props.viewer && model.position) {
      const errorEntity = props.viewer.entities.add({
        name: `${model.name} (加载失败)`,
        position: Cesium.Cartesian3.fromDegrees(
          model.position.longitude,
          model.position.latitude,
          model.position.height || 0
        ),
        billboard: {
          image: 'data:image/png;base64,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', // 使用内嵌的错误图标
          scale: 0.5,
          color: Cesium.Color.RED
        },
        label: {
          text: errorMessage,
          font: '14px sans-serif',
          fillColor: Cesium.Color.WHITE,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          outlineWidth: 2,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          pixelOffset: new Cesium.Cartesian2(0, -10)
        }
      });
      
      modelEntities.value[model.id] = errorEntity;
    }
  }
};

// 加载3D Tileset模型
const loadTilesetModel = async (model: ModelInfo) => {
  if (!props.viewer) return null;
  
  // 使用Cesium 3D Tiles加载参数
  const tileset = await Cesium.Cesium3DTileset.fromUrl(model.url, {
    maximumScreenSpaceError: 8
    // Cesium 1.94+版本不再支持maximumMemoryUsage
  });

  // 添加到场景
  props.viewer.scene.primitives.add(tileset);

  // 设置位置和高度
  if (model.position) {
    const center = Cesium.Cartographic.fromDegrees(
      model.position.longitude,
      model.position.latitude,
      model.position.height || 0
    );

    const initialHeight = model.initialHeight || 0;
    const surfacePosition = Cesium.Cartesian3.fromRadians(
      center.longitude,
      center.latitude,
      0.0
    );

    const heightOffset = Cesium.Cartesian3.fromRadians(
      center.longitude,
      center.latitude,
      initialHeight
    );

    const translation = Cesium.Cartesian3.subtract(
      heightOffset,
      surfacePosition,
      new Cesium.Cartesian3()
    );

    tileset.modelMatrix = Cesium.Matrix4.fromTranslation(translation);
  }

  // 设置缩放比例
  if (model.scale && model.scale !== 1.0) {
    const scale = model.scale;
    const scaleMatrix = Cesium.Matrix4.fromScale(
      new Cesium.Cartesian3(scale, scale, scale)
    );

    Cesium.Matrix4.multiply(
      tileset.modelMatrix,
      scaleMatrix,
      tileset.modelMatrix
    );
  }

  return tileset;
};

// 加载GLB模型
const loadGlbModel = (model: ModelInfo) => {
  if (!props.viewer) return null;

  // 计算位置
  const position = Cesium.Cartesian3.fromDegrees(
    model.position?.longitude || 0,
    model.position?.latitude || 0,
    model.position?.height || 0
  );

  // 创建方向
  let orientation = Cesium.Transforms.headingPitchRollQuaternion(
    position,
    new Cesium.HeadingPitchRoll(
      Cesium.Math.toRadians(model.rotation?.heading || 0),
      Cesium.Math.toRadians(model.rotation?.pitch || 0),
      Cesium.Math.toRadians(model.rotation?.roll || 0)
    )
  );

  // 添加实体
  const entity = props.viewer.entities.add({
    name: model.name,
    position: position,
    orientation: orientation,
    model: {
      uri: model.url,
      minimumPixelSize: 128,
      maximumScale: 80000,
      scale: model.scale || 1.0,
      runAnimations: true,
      distanceDisplayCondition: undefined
    }
  });

  return entity;
};

// 加载点云数据
const loadPointCloudModel = async (model: ModelInfo) => {
  if (!props.viewer) return null;

  // 对于点云数据，我们现在使用标准的3D Tileset加载
  const pointCloud = await Cesium.Cesium3DTileset.fromUrl(model.url, {
    maximumScreenSpaceError: 16
  });

  // 添加到场景
  props.viewer.scene.primitives.add(pointCloud);

  // 设置位置和高度
  if (model.position) {
    const center = Cesium.Cartographic.fromDegrees(
      model.position.longitude,
      model.position.latitude,
      model.position.height || 0
    );

    const initialHeight = model.initialHeight || 0;
    const surfacePosition = Cesium.Cartesian3.fromRadians(
      center.longitude,
      center.latitude,
      0.0
    );

    const heightOffset = Cesium.Cartesian3.fromRadians(
      center.longitude,
      center.latitude,
      initialHeight
    );

    const translation = Cesium.Cartesian3.subtract(
      heightOffset,
      surfacePosition,
      new Cesium.Cartesian3()
    );

    pointCloud.modelMatrix = Cesium.Matrix4.fromTranslation(translation);
  }

  // 增强点云渲染效果
  if (props.viewer) {
    // 启用点云衰减，使点更清晰
    props.viewer.scene.pointCloudShading.attenuation = true;
    
    // 启用眼球穹顶照明，改善视觉质量
    props.viewer.scene.pointCloudShading.eyeDomeLighting = true;
    
    // 调整点大小
    props.viewer.scene.pointCloudShading.maximumAttenuation = 2.0;
    
    // 可选：根据高度设置样式
    pointCloud.style = new Cesium.Cesium3DTileStyle({
      pointSize: 3,
      color: "color('white')"
    });
  }

  return pointCloud;
};

// 加载B3DM模型 - 直接使用tileset加载
const loadB3dmModel = async (model: ModelInfo) => {
  if (!props.viewer) return null;

  // B3DM现在同样使用标准的3D Tileset加载
  const b3dmTileset = await Cesium.Cesium3DTileset.fromUrl(model.url);

  // 添加到场景
  props.viewer.scene.primitives.add(b3dmTileset);

  // 设置位置和高度
  if (model.position) {
    const center = Cesium.Cartographic.fromDegrees(
      model.position.longitude,
      model.position.latitude,
      model.position.height || 0
    );

    const surfacePosition = Cesium.Cartesian3.fromRadians(
      center.longitude,
      center.latitude,
      0.0
    );

    const heightOffset = Cesium.Cartesian3.fromRadians(
      center.longitude,
      center.latitude,
      model.initialHeight || 0
    );

    const translation = Cesium.Cartesian3.subtract(
      heightOffset,
      surfacePosition,
      new Cesium.Cartesian3()
    );

    b3dmTileset.modelMatrix = Cesium.Matrix4.fromTranslation(translation);
  }

  // 设置缩放比例
  if (model.scale && model.scale !== 1.0) {
    const scale = model.scale;
    const scaleMatrix = Cesium.Matrix4.fromScale(
      new Cesium.Cartesian3(scale, scale, scale)
    );

    Cesium.Matrix4.multiply(
      b3dmTileset.modelMatrix,
      scaleMatrix,
      b3dmTileset.modelMatrix
    );
  }

  return b3dmTileset;
};

// 更新模型高度
const updateModelHeight = (modelId: string, height: number) => {
  const model = props.modelData?.find(m => m.id === modelId);
  const entity = modelEntities.value[modelId];

  if (!model || !entity || !props.viewer) return;

  // 根据模型类型更新高度
  switch (model.type) {
    case 'tileset':
    case 'pointcloud':
    case 'b3dm':
      // 3D Tileset 类型的高度更新
      if (entity.modelMatrix) {
        const cartographic = Cesium.Cartographic.fromCartesian(
          entity.boundingSphere.center
        );
        const surface = Cesium.Cartesian3.fromRadians(
          cartographic.longitude,
          cartographic.latitude,
          0.0
        );
        const offset = Cesium.Cartesian3.fromRadians(
          cartographic.longitude,
          cartographic.latitude,
          height
        );
        const translation = Cesium.Cartesian3.subtract(
          offset,
          surface,
          new Cesium.Cartesian3()
        );
        entity.modelMatrix = Cesium.Matrix4.fromTranslation(translation);
      }
      break;
    case 'glb':
      // GLB 模型的高度更新
      if (entity.position && model.position) {
        entity.position = new Cesium.ConstantPositionProperty(
          Cesium.Cartesian3.fromDegrees(
            model.position.longitude,
            model.position.latitude,
            height
          )
        );
      }
      break;
  }
};

// 处理高度变化
const onHeightChange = () => {
  if (!selectedModel.value) return;

  updateModelHeight(selectedModel.value.id, modelHeight.value);

  // 发送高度变化事件
  emit('modelHeightChange', selectedModel.value.id, modelHeight.value);
};

// 切换模型可见性
const toggleVisibility = () => {
  if (!selectedModel.value) return;

  const modelId = selectedModel.value.id;
  const entity = modelEntities.value[modelId];

  if (entity) {
    updateEntityVisibility(entity, modelVisible.value);

    // 发送可见性变化事件
    emit('modelVisibilityChange', modelId, modelVisible.value);
  }
};

// 更新实体可见性
const updateEntityVisibility = (entity: any, visible: boolean) => {
  if (!entity) return;

  // 对于Cesium3DTileset对象
  if (entity.show !== undefined) {
    entity.show = visible;
  }
  // 对于实体对象
  else if (entity.isEntity) {
    entity.show = visible;
  }
};

// 更新所有模型的可见性
const updateModelVisibility = () => {
  if (!props.modelData) return;

  // 隐藏所有模型
  for (const modelId in modelEntities.value) {
    const entity = modelEntities.value[modelId];
    if (entity) {
      updateEntityVisibility(entity, false);
    }
  }

  // 只显示选中的模型
  if (selectedModel.value) {
    const entity = modelEntities.value[selectedModel.value.id];
    if (entity) {
      updateEntityVisibility(entity, modelVisible.value);
    }
  }
};

// 重置高度
const resetHeight = () => {
  if (!selectedModel.value) return;

  const initialHeight = selectedModel.value.initialHeight || 0;
  modelHeight.value = initialHeight;
  updateModelHeight(selectedModel.value.id, initialHeight);

  // 发送高度变化事件
  emit('modelHeightChange', selectedModel.value.id, initialHeight);
};

// 定位到模型
const zoomToModel = () => {
  if (!props.viewer || !selectedModel.value) return;

  const entity = modelEntities.value[selectedModel.value.id];
  if (!entity) return;

  // 对于Cesium3DTileset对象
  if (entity.boundingSphere) {
    props.viewer.zoomTo(
      entity,
      new Cesium.HeadingPitchRange(0.0, -0.5, entity.boundingSphere.radius * 2.0)
    );
  }
  // 对于实体对象
  else if (entity.isEntity) {
    props.viewer.zoomTo(entity);
  }

  // 发送定位事件
  emit('zoomToModel', selectedModel.value.id);
};

// 移除所有模型
const removeAllModels = () => {
  if (!props.viewer) return;

  // 移除每个模型
  for (const modelId in modelEntities.value) {
    const entity = modelEntities.value[modelId];
    if (entity) {
      // 针对不同类型的模型采用不同的移除方法
      if (entity.isEntity) {
        props.viewer.entities.remove(entity);
      } else {
        props.viewer.scene.primitives.remove(entity);
      }
    }
  }

  // 清空模型实体引用
  modelEntities.value = {};
};

// 监听属性变化
watch(() => props.modelData, loadModels, { deep: true });
watch(() => props.enabled, (newValue) => {
  if (newValue) {
    loadModels();
  } else {
    removeAllModels();
  }
});

// 组件挂载时加载模型
onMounted(async () => {
  if (props.enabled && props.modelData) {
    await loadModels();
  }
});

// 组件卸载时移除模型
onUnmounted(() => {
  removeAllModels();
});
</script>

<style scoped>
.model-controls {
  position: absolute;
  top: 250px;
  left: 10px;
  background: rgba(38, 38, 38, 0.95);
  padding: 12px;
  border-radius: 4px;
  color: white;
  width: 200px;
  font-family: sans-serif;
  z-index: 999;
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.5);
}

.controls-title {
  font-weight: bold;
  margin-bottom: 12px;
  text-align: center;
  font-size: 14px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.2);
  padding-bottom: 8px;
}

.model-selector {
  margin-bottom: 10px;
}

.model-selector select {
  width: 100%;
  padding: 5px;
  border-radius: 3px;
  background-color: #333;
  color: white;
  border: 1px solid #555;
}

.model-info {
  margin-bottom: 12px;
  background: rgba(0, 0, 0, 0.2);
  padding: 8px;
  border-radius: 3px;
}

.info-item {
  margin-bottom: 6px;
  font-size: 12px;
  display: flex;
  align-items: flex-start;
}

.info-item:last-child {
  margin-bottom: 0;
}

.info-item .label {
  width: 75px;
  color: rgba(255, 255, 255, 0.7);
}

.info-item .value {
  flex: 1;
  word-break: break-all;
}

.height-control {
  margin-bottom: 12px;
}

.control-label {
  font-size: 12px;
  margin-bottom: 6px;
  color: rgba(255, 255, 255, 0.9);
}

.slider-container {
  margin-bottom: 8px;
}

.slider-container input {
  width: 100%;
}

.number-input {
  text-align: center;
}

.number-input input {
  width: 60px;
  padding: 4px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: white;
  border-radius: 3px;
  text-align: center;
}

.visibility-control {
  margin-bottom: 12px;
  font-size: 12px;
}

.visibility-control input {
  margin-right: 6px;
}

.model-actions {
  display: flex;
  gap: 8px;
}

.action-button {
  flex: 1;
  padding: 6px 8px;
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
  opacity: 0.7;
}

.action-button .icon {
  margin-right: 4px;
  font-size: 10px;
}
</style>