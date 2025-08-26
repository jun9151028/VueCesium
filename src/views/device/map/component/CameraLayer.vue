<template>
    <div class="camera-layer-info" v-if="showInfo">
        <div class="info-title">摄像头信息</div>
        <div class="info-content">已加载 {{ cameraCount }} 个摄像头</div>
        <button @click="showInfo = false" class="info-close">关闭</button>
    </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue';
import * as Cesium from 'cesium';

const props = defineProps<{
    viewer: Cesium.Viewer | null,
    data: any[] | undefined,
    enabled: boolean
}>();

const emit = defineEmits<{
    (e: 'cameraClick', camera: any, position: Cesium.Cartesian3): void
}>();

const dataSource = ref<Cesium.GeoJsonDataSource | null>(null);
const cameraCount = ref(0);
const showInfo = ref(true);

// 将摄像头数据转换为GeoJSON格式
const convertToGeoJson = (data: any[]) => {
    const features = data.map(camera => ({
        type: "Feature",
        properties: {
            id: camera.Id,
            name: camera.Name || '',
            deviceFacId: camera.DeviceFacId || '',
            projectCode: camera.ProjectCode || '',
            cameraType: camera.CameraType || '',
            url: camera.Url || ''
        },
        geometry: camera.geometry || {
            type: "Point",
            coordinates: [
                camera.geometry?.coordinates?.[0] || 120.0,
                camera.geometry?.coordinates?.[1] || 30.0
            ]
        }
    }));
    return {
        type: "FeatureCollection",
        features: features
    };
};

// 加载摄像头图层
const loadCameras = async () => {
    if (!props.viewer || !props.data || !props.enabled) return;
    // 清除之前的数据源
    if (dataSource.value) {
        await props.viewer.dataSources.remove(dataSource.value);
        dataSource.value = null;
    }

    // 转换为GeoJSON
    const geoJson = convertToGeoJson(props.data);
    cameraCount.value = props.data.length;

    // 加载GeoJSON数据
    const dsPromise = Cesium.GeoJsonDataSource.load(geoJson, {
        markerSize: 1,  
        clampToGround: true  // 保持贴地
    });

    dataSource.value = await dsPromise;
    await props.viewer.dataSources.add(dataSource.value);

    // 自定义样式
    customizeEntities();

    // 添加点击事件处理
    setupClickHandler();
};

// 自定义摄像头实体样式
const customizeEntities = () => {
    if (!dataSource.value) return;

    const entities = dataSource.value.entities.values;

    for (let i = 0; i < entities.length; i++) {
        const entity = entities[i];

        if (entity.position) {
            const properties = entity.properties;
            let iconUrl = 'src/assets/camera_ball.png';

            if (properties && properties.cameraType) {
                const cameraType = properties.cameraType.getValue();
                if (cameraType === '枪机') {
                    iconUrl = 'src/assets/camera_gun.png';
                }
            }

            entity.billboard = new Cesium.BillboardGraphics({
                image: iconUrl,
                width: 32,
                height: 32,
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
            });
        }
    }
};

// 设置点击事件处理
const setupClickHandler = () => {
    if (!props.viewer) return;

    // 创建点击事件处理器
    const handler = new Cesium.ScreenSpaceEventHandler(props.viewer.canvas);

    // 监听左键点击
    handler.setInputAction((click: { position: Cesium.Cartesian2 }) => {
        const pickedFeature = props.viewer!.scene.pick(click.position);

        if (Cesium.defined(pickedFeature) && pickedFeature.id && pickedFeature.id.properties) {
            // 获取摄像头ID
            const id = pickedFeature.id.properties.id?.getValue();
            if (id) {
                // 找到对应的摄像头数据
                const camera = props.data?.find(cam => cam.Id === id);
                if (camera) {
                    // 获取点击位置的3D坐标
                    const cartesian = props.viewer!.scene.pickPosition(click.position);
                    if (cartesian) {
                        emit('cameraClick', camera, cartesian);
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

// 监听属性变化，重新加载图层
watch(() => props.data, loadCameras, { deep: true });
watch(() => props.enabled, (newEnabled) => {
    if (newEnabled) {
        loadCameras();
    } else {
        // 当禁用时清除资源
        cleanupResources();
    }
});

// 清理资源
const cleanupResources = async () => {
    if (props.viewer && dataSource.value) {
        await props.viewer.dataSources.remove(dataSource.value);
        dataSource.value = null;
    }
};

// 组件挂载时加载图层
onMounted(loadCameras);

// 组件卸载时清理资源
onUnmounted(() => {
    cleanupResources();
});
</script>

<style scoped>
.camera-layer-info {
    position: absolute;
    bottom: 40px;
    right: 10px;
    background: rgba(38, 38, 38, 0.95);
    color: white;
    padding: 10px;
    border-radius: 4px;
    z-index: 999;
    font-family: sans-serif;
    font-size: 12px;
    width: 200px;
    box-shadow: 0 0 10px rgba(0, 0, 0, 0.5);
}

.info-title {
    font-weight: bold;
    margin-bottom: 5px;
    font-size: 14px;
}

.info-content {
    margin-bottom: 10px;
}

.info-close {
    padding: 3px 8px;
    background: #3498db;
    border: none;
    color: white;
    cursor: pointer;
    border-radius: 3px;
    font-size: 12px;
}

.info-close:hover {
    background: #2980b9;
}
</style>