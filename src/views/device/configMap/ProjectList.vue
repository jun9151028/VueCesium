<template>
  <div class="project-list">
    <div v-if="projects.length === 0" class="empty-state">
      <div class="empty-icon">📁</div>
      <h3>暂无项目</h3>
      <p>点击"创建新项目"开始配置您的第一个项目</p>
    </div>
    
    <div v-else class="projects-grid">
      <div v-for="project in projects" :key="project.id" class="project-card">
        <div class="project-header">
          <h3 class="project-title">{{ project.name }}</h3>
          <div class="project-date">创建于: {{ formatDate(project.createdAt) }}</div>
        </div>
        
        <div class="project-body">
          <p class="project-description">{{ project.description }}</p>
          
          <div class="project-features">
            <div v-if="project.features.includes('cameras')" class="feature-tag cameras">
              <span class="icon">📷</span> 摄像头
            </div>
            <div v-if="project.features.includes('tracks')" class="feature-tag tracks">
              <span class="icon">🛣️</span> 轨迹
            </div>
            <div v-if="project.features.includes('models')" class="feature-tag models">
              <span class="icon">🏙️</span> 3D模型
            </div>
            <div v-if="project.features.includes('areas')" class="feature-tag areas">
              <span class="icon">📍</span> 区域
            </div>
          </div>
        </div>
        
        <div class="project-actions">
          <button @click="$emit('view', project.id)" class="btn view-btn">
            查看
          </button>
          <button @click="$emit('edit', project.id)" class="btn edit-btn">
            编辑
          </button>
          <button @click="$emit('delete', project.id)" class="btn delete-btn">
            删除
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { defineProps, defineEmits } from 'vue';

interface Project {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  features: string[];
}

defineProps<{
  projects: Project[];
}>();

defineEmits<{
  (e: 'edit', projectId: string): void;
  (e: 'delete', projectId: string): void;
  (e: 'view', projectId: string): void;
}>();

// 格式化日期
const formatDate = (dateString: string): string => {
  const date = new Date(dateString);
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};
</script>

<style scoped>
.project-list {
  width: 100%;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  background-color: #f9f9f9;
  border-radius: 8px;
  text-align: center;
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 20px;
}

.empty-state h3 {
  margin: 0 0 10px 0;
  color: #333;
}

.empty-state p {
  color: #666;
  margin: 0;
}

.projects-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
  gap: 20px;
}

.project-card {
  background-color: white;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
  overflow: hidden;
  transition: transform 0.3s, box-shadow 0.3s;
}

.project-card:hover {
  transform: translateY(-5px);
  box-shadow: 0 10px 20px rgba(0, 0, 0, 0.12);
}

.project-header {
  padding: 15px 20px;
  border-bottom: 1px solid #f0f0f0;
  background-color: #f8f9fa;
}

.project-title {
  margin: 0;
  font-size: 18px;
  color: #333;
}

.project-date {
  font-size: 12px;
  color: #777;
  margin-top: 5px;
}

.project-body {
  padding: 20px;
}

.project-description {
  color: #555;
  margin: 0 0 15px 0;
  line-height: 1.5;
}

.project-features {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 15px;
}

.feature-tag {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 500;
}

.feature-tag .icon {
  margin-right: 4px;
}

.cameras {
  background-color: #e3f2fd;
  color: #0277bd;
}

.tracks {
  background-color: #e8f5e9;
  color: #2e7d32;
}

.models {
  background-color: #fff3e0;
  color: #ef6c00;
}

.areas {
  background-color: #f3e5f5;
  color: #7b1fa2;
}

.project-actions {
  display: flex;
  padding: 15px 20px;
  background-color: #fafafa;
  border-top: 1px solid #f0f0f0;
}

.btn {
  flex: 1;
  padding: 8px 12px;
  border: none;
  border-radius: 4px;
  font-size: 14px;
  cursor: pointer;
  transition: background-color 0.2s;
  margin: 0 5px;
}

.view-btn {
  background-color: #e3f2fd;
  color: #1976d2;
}

.view-btn:hover {
  background-color: #bbdefb;
}

.edit-btn {
  background-color: #fff8e1;
  color: #f57f17;
}

.edit-btn:hover {
  background-color: #ffecb3;
}

.delete-btn {
  background-color: #ffebee;
  color: #c62828;
}

.delete-btn:hover {
  background-color: #ffcdd2;
}
</style> 