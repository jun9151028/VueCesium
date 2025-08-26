import { ref } from 'vue';
import { MapConfig } from '../types/mapConfig';
import { projectConfigs } from '../data/projectConfig';

/**
 *  配置服务类
 *  负责提供地图和各种图层的配置信息
 */
class ConfigService {
  private currentConfig = ref<MapConfig | null>(null);

  // 获取指定项目配置
  async getConfig(projectId: string): Promise<MapConfig | null> {
    // 模拟API获取请求
    await new Promise(resolve => setTimeout(resolve, 300));
    
    if(projectId in projectConfigs) {
      this.currentConfig.value = projectConfigs[projectId];
      return this.currentConfig.value;
    } else if ('complete' in projectConfigs) {
      // 如果找不到指定的项目，但存在完整项目配置，则使用完整项目配置
      console.warn(`未找到项目配置 ${projectId}，使用默认完整项目配置`);
      this.currentConfig.value = projectConfigs['complete'];
      return this.currentConfig.value;
    } else {
      // 如果连完整项目配置都不存在，返回null
      console.error(`未找到项目配置 ${projectId}，且无默认配置可用`);
      return null;
    }
  }

  
  // 获取当前配置
  getCurrentConfig(): MapConfig | null {
    return this.currentConfig.value;
  }
  
  // 获取所有可用配置列表
  async getProjects(): Promise<{id: string, name: string}[]> {
    return Object.entries(projectConfigs).map(([id, config]) => ({
      id,
      name: config.projectName
    }));
  }
}

export const configService = new ConfigService(); 
