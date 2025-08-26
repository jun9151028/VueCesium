<template>
  <div class="project-selector">
    <label>选择项目:</label>
    <select v-model="selectedProject" @change="handleChange">
      <option v-for="project in projects" :key="project.id" :value="project.id">
        {{ project.name }}
      </option>
    </select>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { configService } from '/@/services/configService';

const emit = defineEmits<{
  (e: 'change', projectId: string): void
}>();

const projects = ref<{id: string, name: string}[]>([]);
const selectedProject = ref('');

const handleChange = () => {
  emit('change', selectedProject.value);
};

onMounted(async () => {
  // 加载项目列表
  projects.value = await configService.getProjects();
  
  // 设置默认选中项目为cameras-only（测试1）
  const defaultProjectId = 'cameras-only';
  
  // 检查默认项目是否存在
  const defaultProject = projects.value.find(p => p.id === defaultProjectId);
  
  if (defaultProject) {
    selectedProject.value = defaultProjectId;
  } else if (projects.value.length > 0) {
    // 如果找不到默认项目，则选择第一个
    selectedProject.value = projects.value[0].id;
  }
  
  // 发送change事件，通知父组件加载选中的项目
  if (selectedProject.value) {
    emit('change', selectedProject.value);
  }
});
</script>

<style scoped>
.project-selector {
  position: absolute;
  top: 10px;
  left: 10px;
  background: rgba(38, 38, 38, 0.95);
  width: 200px;
  padding: 8px;
  border-radius: 4px;
  color: white;
  font-family: sans-serif;
  display: flex;
  align-items: center;
  gap: 8px;
  z-index: 999;
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.5);
}

.project-selector label {
  font-size: 14px;
}

.project-selector select {
  width: 100px;
  padding: 4px 8px;
  border-radius: 3px;
  border: none;
  background: white;
  font-size: 14px;
}
</style> 