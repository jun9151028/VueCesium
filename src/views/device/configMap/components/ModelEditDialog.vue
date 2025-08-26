<template>
  <div v-if="visible" class="cesium-modal">
    <div class="cesium-modal-overlay" @click="cancel"></div>
    <div class="cesium-modal-container">
      <div class="cesium-modal-header">
        <h3>{{ isEdit ? '编辑3D模型' : '添加3D模型' }}</h3>
        <button @click="cancel" class="close-button">×</button>
      </div>
      
      <div class="cesium-modal-content">
        <div class="modal-form-grid">
          <div class="form-column">
            <div class="cesium-form-group">
              <label for="model-name">模型名称</label>
              <input id="model-name" v-model="formData.name" type="text" class="cesium-input" placeholder="输入模型名称">
            </div>
            
            <div class="cesium-form-group">
              <label for="model-type">模型类型</label>
              <select id="model-type" v-model="formData.type" class="cesium-select">
                <option value="glb">GLB模型</option>
                <option value="tileset">3D Tiles</option>
                <option value="pointcloud">点云</option>
                <option value="b3dm">B3DM模型</option>
              </select>
            </div>
            
            <div class="cesium-form-group">
              <label for="model-url">模型URL</label>
              <input id="model-url" v-model="formData.url" type="text" class="cesium-input" placeholder="输入模型URL地址">
            </div>
          </div>
          
          <div class="form-column">
            <div class="cesium-form-group">
              <label>模型位置</label>
              <div class="position-inputs">
                <div>
                  <label for="longitude">经度</label>
                  <input id="longitude" v-model.number="formData.position.longitude" type="number" step="0.00001" class="cesium-input">
                </div>
                <div>
                  <label for="latitude">纬度</label>
                  <input id="latitude" v-model.number="formData.position.latitude" type="number" step="0.00001" class="cesium-input">
                </div>
                <div>
                  <label for="height">高度</label>
                  <input id="height" v-model.number="formData.position.height" type="number" step="1" class="cesium-input">
                </div>
              </div>
              <button @click="startPickingLocation" class="cesium-button small mt-2">从地图选择位置</button>
            </div>
          </div>
        </div>
        
        <div class="cesium-modal-footer">
          <button @click="cancel" class="btn cancel-btn">取消</button>
          <button @click="save" class="btn save-btn">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, watch, defineProps, defineEmits } from 'vue';

const props = defineProps<{
  visible: boolean;
  modelData?: any;
  isEdit: boolean;
}>();

const emit = defineEmits([
  'update:visible',
  'save',
  'cancel',
  'pick-location'
]);

// 默认模型表单数据
const defaultForm = {
  id: '',
  name: '',
  type: 'glb',
  url: '',
  position: {
    longitude: 119.85,
    latitude: 30.20,
    height: 0
  },
  scale: {
    x: 1.0,
    y: 1.0,
    z: 1.0
  },
  rotation: {
    x: 0,
    y: 0,
    z: 0
  }
};

// 表单数据
const formData = reactive({...defaultForm});

// 监听modelData变化，更新表单
watch(() => props.modelData, (newValue) => {
  if (newValue) {
    // 复制数据到表单
    Object.assign(formData, JSON.parse(JSON.stringify(newValue)));
    
    // 确保结构存在
    if (!formData.position) {
      formData.position = { longitude: 119.85, latitude: 30.20, height: 0 };
    }
    if (!formData.scale) {
      formData.scale = { x: 1.0, y: 1.0, z: 1.0 };
    }
    if (!formData.rotation) {
      formData.rotation = { x: 0, y: 0, z: 0 };
    }
  } else {
    // 如果没有传入数据，重置为默认值
    Object.assign(formData, defaultForm);
  }
}, { immediate: true, deep: true });

// 关闭对话框
const cancel = () => {
  emit('update:visible', false);
  emit('cancel');
};

// 保存模型
const save = () => {
  // 验证表单
  if (!formData.name) {
    alert('请输入模型名称');
    return;
  }
  
  if (!formData.url) {
    alert('请输入模型URL');
    return;
  }
  
  // 发送保存事件
  emit('save', JSON.parse(JSON.stringify(formData)));
  
  // 关闭对话框
  emit('update:visible', false);
};

// 开始选择位置
const startPickingLocation = () => {
  emit('pick-location');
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
  width: 700px;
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

.modal-form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  margin-bottom: 20px;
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

.position-inputs {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 10px;
  margin-bottom: 5px;
}

.position-inputs > div > label {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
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

.cesium-textarea {
  resize: vertical;
  min-height: 80px;
}

.cesium-button {
  background-color: #3498db;
  color: white;
  border: none;
  border-radius: 4px;
  padding: 8px 12px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.cesium-button.small {
  font-size: 13px;
  padding: 6px 10px;
}

.cesium-button:hover {
  background-color: #2980b9;
}

.mt-2 {
  margin-top: 8px;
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

.cancel-btn {
  background-color: rgba(255, 255, 255, 0.1);
  color: white;
}

.save-btn {
  background-color: #3498db;
  color: white;
}

.save-btn:hover {
  background-color: #2980b9;
}
</style> 