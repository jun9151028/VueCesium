<template>
  <div class="project-manager">
    <div class="header">
      <h1>项目配置管理</h1>
      <div class="actions">
        <router-link to="/device/configMap/create" class="btn create-btn">
          <i class="icon">+</i> 创建新项目
        </router-link>
      </div>
    </div>
    
    <ProjectList 
      :projects="projects" 
      @edit="handleEditProject" 
      @delete="handleDeleteProject"
      @view="handleViewProject"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import ProjectList from './ProjectList.vue';

const router = useRouter();

// 模拟项目数据
const projects = ref([
  {
    id: 'project1',
    name: '城市监控项目',
    description: '城市主要路口的监控摄像头系统',
    createdAt: '2025-05-10',
    features: ['cameras', 'tracks']
  },
  {
    id: 'project2',
    name: '园区安防系统',
    description: '工业园区综合安防监控系统',
    createdAt: '2025-06-15',
    features: ['cameras', 'models', 'areas']
  },
  {
    id: 'project3',
    name: '无人机巡检路线',
    description: '电力线路无人机自动巡检路线配置',
    createdAt: '2025-07-22',
    features: ['tracks']
  }
]);

// 编辑项目
const handleEditProject = (projectId) => {
  router.push(`/device/configMap/edit/${projectId}`);
};

// 删除项目
const handleDeleteProject = (projectId) => {
  // 在实际应用中，这里应该有确认对话框
  projects.value = projects.value.filter(p => p.id !== projectId);
  // 实际应用中应调用API删除项目
  alert(`项目${projectId}已删除`);
};

// 查看项目
const handleViewProject = (projectId) => {
  router.push(`/device/map?project=${projectId}`);
};

// 加载项目列表
onMounted(() => {
  // 实际应用中应从API获取项目列表
  console.log('加载项目列表...');
});
</script>

<style scoped>
.project-manager {
  padding: 20px;
  max-width: 1200px;
  margin: 0 auto;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 30px;
  padding-bottom: 15px;
  border-bottom: 1px solid #eaeaea;
}

.header h1 {
  margin: 0;
  font-size: 24px;
  color: #333;
}

.actions {
  display: flex;
  gap: 10px;
}

.btn {
  display: inline-flex;
  align-items: center;
  padding: 8px 16px;
  border-radius: 4px;
  font-size: 14px;
  cursor: pointer;
  text-decoration: none;
  transition: all 0.3s;
}

.create-btn {
  background-color: #4CAF50;
  color: white;
}

.create-btn:hover {
  background-color: #45a049;
}

.icon {
  margin-right: 6px;
  font-weight: bold;
}
</style> 