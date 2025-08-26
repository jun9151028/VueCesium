import request from '/@/utils/request';

// 查询摄像头列表
export function listCameraDevice(query:any) {
	return request({
		url: '/JtCameraDevice/list',
		method: 'get',
		params: query
	})
}

// 查询摄像头，返回geojson
export function getAllCameraDevice(project:any) {
	return request({
		url: '/JtCameraDevice/all?project=' + project,
		method: 'get'
	})
}

// 查询路线，返回geojson
export function getAllRouteLine(project:any) {
	return request({
		url: '/JtRouteLine/all?project=' + project,
		method: 'get'
	})
}

// 查询面，返回geojson
export function getAllLandCover(project:any) {
	return request({
		url: '/JtLandCover/all?project=' + project,
		method: 'get'
	})
}

// Jun: 获取摄像头详情
export function getCameraInfo(id: number) {
	return request({
		url: '/JtCameraDevice/detail?id=' + id,
		method: 'get'
	})
}

// Jun: 获取移动轨迹
export function getMoveLocs(deviceId: any,startTime: any,endTime: any) {
	return request({
		url: '/JtMoveLoc/MoveLocs?deviceId=' + deviceId+'&startTime='+startTime + '&endTime='+endTime,
		method: 'get'
	})
}



