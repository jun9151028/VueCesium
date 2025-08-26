<template>
  <div v-if="visible" class="cesium-modal">
    <div class="cesium-modal-overlay" @click="cancel"></div>
    <div class="cesium-modal-container">
      <div class="cesium-modal-header">
        <h3>{{ isEdit ? '编辑摄像头' : '添加摄像头' }}</h3>
        <button @click="cancel" class="close-button">×</button>
      </div>
      
      <div class="cesium-modal-content">
        <div class="modal-form-grid">
          <div class="form-column">
            <div class="cesium-form-group">
              <label for="camera-name">摄像头名称</label>
              <input id="camera-name" v-model="formData.Name" type="text" class="cesium-input" placeholder="输入摄像头名称">
            </div>
            
            <div class="cesium-form-group">
              <label for="camera-id">设备编号</label>
              <input id="camera-id" v-model="formData.Id" type="text" class="cesium-input" placeholder="如：SHTZW_CAMERA_XC_C2">
            </div>
            
            <div class="cesium-form-group">
              <label for="project-id">项目编号</label>
              <input id="project-id" v-model="formData.ProjectId" type="text" class="cesium-input" placeholder="如：三航台州湾陆岛">
            </div>
            
            <div class="cesium-form-group">
              <label for="camera-type">摄像头类型</label>
              <select id="camera-type" v-model="formData.CameraType" class="cesium-select">
                <option value="球机">球机</option>
                <option value="枪机">枪机</option>
              </select>
            </div>
          </div>
          
          <div class="form-column">
            <div class="cesium-form-group">
              <label for="device-sn">设备SN</label>
              <input id="device-sn" v-model="formData.DeviceSN" type="text" class="cesium-input" placeholder="如：K51553445">
            </div>
            
            <div class="cesium-form-group">
              <label for="video-url">视频URL</label>
              <input id="video-url" v-model="formData.VideoURL" type="text" class="cesium-input" placeholder="输入视频地址">
            </div>
            
            <div class="cesium-form-group">
              <label for="remark">备注</label>
              <textarea id="remark" v-model="formData.Remark" class="cesium-textarea" placeholder="输入备注信息" rows="3"></textarea>
            </div>
            
            <div class="cesium-form-group">
              <label>位置坐标</label>
              <div class="coordinates-input">
                <div class="coordinates-display">
                  <span v-if="formData.geometry && formData.geometry.coordinates">
                    经度: {{ formData.geometry.coordinates[0].toFixed(6) }}°, 
                    纬度: {{ formData.geometry.coordinates[1].toFixed(6) }}°
                  </span>
                  <span v-else>未设置坐标</span>
                </div>
                <button @click="startPickingLocation" class="cesium-button small">从地图选择位置</button>
              </div>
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
  cameraData?: any;
  isEdit: boolean;
}>();

const emit = defineEmits([
  'update:visible',
  'save',
  'cancel',
  'pick-location'
]);

// 默认摄像头表单数据
const defaultForm = {
  Id: '',
  Name: '',
  CameraType: '球机',
  ProjectId: '',
  DeviceSN: '',
  VideoURL: '',
  Remark: '',
  geometry: {
    coordinates: [119.85, 30.20, 0]
  }
};

// 表单数据
const formData = reactive({...defaultForm});

// 监听cameraData变化，更新表单
watch(() => props.cameraData, (newValue) => {
  if (newValue) {
    // 复制数据到表单
    Object.assign(formData, JSON.parse(JSON.stringify(newValue)));
    
    // 确保geometry结构存在
    if (!formData.geometry) {
      formData.geometry = { coordinates: [119.85, 30.20, 0] };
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

// 保存摄像头
const save = () => {
  // 验证表单
  if (!formData.Name) {
    alert('请输入摄像头名称');
    return;
  }
  
  if (!formData.Id) {
    alert('请输入设备编号');
    return;
  }
  
  if (!formData.ProjectId) {
    alert('请输入项目编号');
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

.coordinates-input {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.coordinates-display {
  background-color: rgba(0, 0, 0, 0.2);
  padding: 8px;
  border-radius: 4px;
  font-size: 14px;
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