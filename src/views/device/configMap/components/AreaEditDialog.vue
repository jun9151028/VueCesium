<template>
  <div v-if="visible" class="cesium-modal">
    <div class="cesium-modal-overlay" @click="cancel"></div>
    <div class="cesium-modal-container">
      <div class="cesium-modal-header">
        <h3>{{ isEdit ? '编辑区域' : '添加区域' }}</h3>
        <button @click="cancel" class="close-button">×</button>
      </div>
      
      <div class="cesium-modal-content">
        <div class="cesium-form-group">
          <label for="area-name">区域名称</label>
          <input id="area-name" v-model="formData.name" type="text" class="cesium-input" placeholder="输入区域名称">
        </div>
        
        <div class="cesium-form-group">
          <label for="area-type">区域类型</label>
          <select id="area-type" v-model="formData.geometry.type" class="cesium-select">
            <option value="Polygon">多边形</option>
            <option value="Circle">圆形</option>
            <option value="Rectangle">矩形</option>
          </select>
        </div>
        
        <div class="cesium-form-group">
          <label>区域坐标</label>
          <div class="coordinates-display">
            <template v-if="formData.geometry.type === 'Polygon' && formData.geometry.coordinates && formData.geometry.coordinates.length > 0">
              多边形: {{ formData.geometry.coordinates[0].length }} 个顶点
            </template>
            <template v-else-if="formData.geometry.type === 'Circle' && formData.geometry.center">
              圆形: 中心点 ({{ formData.geometry.center[0].toFixed(5) }}, {{ formData.geometry.center[1].toFixed(5) }}), 
              半径: {{ formData.geometry.radius }} 米
            </template>
            <template v-else-if="formData.geometry.type === 'Rectangle' && formData.geometry.bounds">
              矩形: 西南角 ({{ formData.geometry.bounds.west.toFixed(5) }}, {{ formData.geometry.bounds.south.toFixed(5) }}), 
              东北角 ({{ formData.geometry.bounds.east.toFixed(5) }}, {{ formData.geometry.bounds.north.toFixed(5) }})
            </template>
            <template v-else>
              未设置坐标
            </template>
          </div>
        </div>
        
        <div class="cesium-form-group">
          <label>外观样式</label>
          <div class="style-group">
            <div class="style-row">
              <label for="fill-color">填充色</label>
              <input id="fill-color" v-model="formData.style.fillColor" type="color" class="cesium-color-input">
              
              <label for="fill-opacity" class="ml-2">透明度</label>
              <input id="fill-opacity" v-model.number="formData.style.fillOpacity" type="range" min="0" max="1" step="0.1" class="cesium-range-input">
              <span class="opacity-value">{{ formData.style.fillOpacity.toFixed(1) }}</span>
            </div>
            
            <div class="style-row">
              <label for="outline-color">边框色</label>
              <input id="outline-color" v-model="formData.style.outlineColor" type="color" class="cesium-color-input">
              
              <label for="outline-width" class="ml-2">宽度</label>
              <input id="outline-width" v-model.number="formData.style.outlineWidth" type="number" min="1" max="10" class="cesium-number-input">
              <span>像素</span>
            </div>
          </div>
        </div>
        
        <div class="action-buttons">
          <button @click="drawOnMap" class="cesium-button">
            <span v-if="isEdit">重新绘制</span>
            <span v-else>在地图上绘制</span>
          </button>
        </div>
        
        <div class="cesium-modal-footer">
          <button @click="cancel" class="btn cancel-btn">取消</button>
          <button @click="save" class="btn save-btn" :disabled="!isValid">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, computed, watch, defineProps, defineEmits } from 'vue';

// 定义区域几何体类型
interface PolygonGeometry {
  type: 'Polygon';
  coordinates: number[][][];
}

interface CircleGeometry {
  type: 'Circle';
  center: number[];
  radius: number;
}

interface RectangleGeometry {
  type: 'Rectangle';
  bounds: {
    west: number;
    south: number;
    east: number;
    north: number;
  };
}

type AreaGeometry = PolygonGeometry | CircleGeometry | RectangleGeometry;

// 区域样式接口
interface AreaStyle {
  fillColor: string;
  fillOpacity: number;
  outlineColor: string;
  outlineWidth: number;
}

// 区域数据接口
export interface AreaData {
  id: string;
  name: string;
  geometry: AreaGeometry;
  style: AreaStyle;
}

const props = defineProps<{
  visible: boolean;
  areaData?: any; // 改为any类型以避免类型检查错误
  isEdit: boolean;
}>();

const emit = defineEmits([
  'update:visible',
  'save',
  'cancel',
  'draw-area'
]);

// 默认区域表单数据
const defaultForm = {
  id: '',
  name: '',
  geometry: {
    type: 'Polygon' as const,
    coordinates: [] as number[][][]
  },
  style: {
    fillColor: '#3498db',
    fillOpacity: 0.5,
    outlineColor: '#ffffff',
    outlineWidth: 2
  }
};

// 表单数据
const formData = reactive({...defaultForm});

// 监听areaData变化，更新表单
watch(() => props.areaData, (newValue) => {
  if (newValue) {
    // 复制数据到表单
    Object.assign(formData, JSON.parse(JSON.stringify(newValue)));
    
    // 确保geometry存在
    if (!formData.geometry) {
      formData.geometry = { type: 'Polygon', coordinates: [] };
    }
    
    // 确保style存在
    if (!formData.style) {
      formData.style = {
        fillColor: '#3498db',
        fillOpacity: 0.5,
        outlineColor: '#ffffff',
        outlineWidth: 2
      };
    }
  } else {
    // 如果没有传入数据，重置为默认值
    Object.assign(formData, defaultForm);
  }
}, { immediate: true, deep: true });

// 检查表单是否有效
const isValid = computed(() => {
  if (!formData.name) return false;
  
  if (formData.geometry.type === 'Polygon') {
    return Array.isArray(formData.geometry.coordinates) && 
           formData.geometry.coordinates.length > 0 && 
           Array.isArray(formData.geometry.coordinates[0]) &&
           formData.geometry.coordinates[0].length >= 3;
  }
  
  if (formData.geometry.type === 'Circle') {
    return Array.isArray(formData.geometry.center) && formData.geometry.radius > 0;
  }
  
  if (formData.geometry.type === 'Rectangle') {
    return formData.geometry.bounds && 
           typeof formData.geometry.bounds.west === 'number' &&
           typeof formData.geometry.bounds.south === 'number' &&
           typeof formData.geometry.bounds.east === 'number' &&
           typeof formData.geometry.bounds.north === 'number';
  }
  
  return false;
});

// 关闭对话框
const cancel = () => {
  emit('update:visible', false);
  emit('cancel');
};

// 保存区域
const save = () => {
  if (!isValid.value) {
    alert('请完善区域信息');
    return;
  }
  
  // 发送保存事件
  emit('save', JSON.parse(JSON.stringify(formData)));
  
  // 关闭对话框
  emit('update:visible', false);
};

// 在地图上绘制
const drawOnMap = () => {
  emit('draw-area', formData.geometry.type);
  emit('update:visible', false);
};
</script>

<style scoped>
.cesium-modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cesium-modal-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.5);
}

.cesium-modal-container {
  position: relative;
  background-color: #2a2a2a;
  border-radius: 5px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
  width: 550px;
  max-width: 90%;
  max-height: 90vh;
  overflow-y: auto;
  color: white;
  z-index: 1001;
}

.cesium-modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.cesium-modal-header h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 500;
}

.close-button {
  background: transparent;
  border: none;
  color: rgba(255, 255, 255, 0.7);
  font-size: 22px;
  cursor: pointer;
}

.cesium-modal-content {
  padding: 20px;
}

.cesium-form-group {
  margin-bottom: 15px;
}

.cesium-form-group label {
  display: block;
  margin-bottom: 5px;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.8);
}

.cesium-input, .cesium-select, .cesium-textarea {
  width: 100%;
  padding: 8px 10px;
  background-color: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  color: white;
  font-size: 14px;
}

.cesium-select {
  height: 37px;
  background-color: #333;
}

.coordinates-display {
  background-color: rgba(0, 0, 0, 0.2);
  padding: 10px;
  border-radius: 4px;
  font-size: 14px;
  min-height: 40px;
}

.action-buttons {
  margin: 20px 0;
}

.style-group {
  background-color: rgba(0, 0, 0, 0.2);
  padding: 10px;
  border-radius: 4px;
}

.style-row {
  display: flex;
  align-items: center;
  margin-bottom: 10px;
}

.style-row:last-child {
  margin-bottom: 0;
}

.style-row label {
  display: inline-block;
  margin: 0 5px 0 0;
  min-width: 60px;
}

.cesium-color-input {
  border: none;
  background: none;
  width: 40px;
  height: 25px;
  padding: 0;
  cursor: pointer;
}

.cesium-range-input {
  width: 150px;
  margin: 0 10px;
}

.cesium-number-input {
  width: 60px;
  padding: 3px 5px;
  background-color: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 3px;
  color: white;
  margin: 0 10px 0 0;
  font-size: 13px;
}

.opacity-value {
  min-width: 30px;
  display: inline-block;
}

.ml-2 {
  margin-left: 20px;
}

.cesium-button {
  background-color: #3498db;
  color: white;
  border: none;
  border-radius: 4px;
  padding: 8px 12px;
  cursor: pointer;
  transition: background-color 0.2s;
  width: 100%;
  font-size: 14px;
}

.cesium-button:hover {
  background-color: #2980b9;
}

.cesium-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 10px;
}

.btn {
  padding: 8px 15px;
  border: none;
  border-radius: 4px;
  font-size: 14px;
  cursor: pointer;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.cancel-btn {
  background-color: rgba(255, 255, 255, 0.1);
  color: white;
}

.save-btn {
  background-color: #3498db;
  color: white;
}

.save-btn:hover:not(:disabled) {
  background-color: #2980b9;
}
</style> 