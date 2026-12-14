/**
 * @file 经济情景生成 (ESG) API 封装
 * @desc 对应后端 com.prcp.business.esg.EsgController
 *       含方案管理、Svensson 利率曲线、Run 历史、情景集、执行 (HJM/PCA/蒙特卡洛)
 *
 * @author zhanghh
 * @since 2026-10-09
 */
import request from './request'

// ===================== 方案管理 =====================

/**
 * <p>查询 ESG 方案列表 (含分页 + 过滤)</p>
 *
 * @param {Object} [params] - { schemeName, keyword, page, size }
 * @returns {Promise<Object>} { items, total }
 */
export function listSchemes(params) {
  return request({ url: '/esg/schemes', method: 'get', params })
}

/**
 * <p>创建 ESG 方案</p>
 *
 * @param {Object} data - 方案字段
 * @returns {Promise<Object>} 新建方案
 */
export function createScheme(data) {
  return request({ url: '/esg/schemes', method: 'post', data })
}

/**
 * <p>查询 ESG 方案详情</p>
 *
 * @param {number|string} id - 方案 ID
 * @returns {Promise<Object>} 方案详情
 */
export function getScheme(id) {
  return request({ url: `/esg/schemes/${id}`, method: 'get' })
}

/**
 * <p>更新 ESG 方案</p>
 *
 * @param {number|string} id - 方案 ID
 * @param {Object} data - 新方案数据
 * @returns {Promise<Object>} 更新后方案
 */
export function updateScheme(id, data) {
  return request({ url: `/esg/schemes/${id}`, method: 'put', data })
}

/**
 * <p>软删 ESG 方案</p>
 *
 * @param {number|string} id - 方案 ID
 * @returns {Promise<void>}
 */
export function deleteScheme(id) {
  return request({ url: `/esg/schemes/${id}`, method: 'delete' })
}

/**
 * <p>克隆 ESG 方案 (复制方案及其下参数/曲线配置)</p>
 *
 * @param {number|string} id - 被克隆方案 ID
 * @param {Object} data - 新方案字段 (name/code/...)
 * @returns {Promise<Object>} 新克隆方案
 */
export function cloneScheme(id, data) {
  return request({ url: `/esg/schemes/${id}/clone`, method: 'post', data })
}

/**
 * <p>查询 ESG 缓存诊断信息 (命中率/容量)</p>
 *
 * @returns {Promise<Object>} 缓存状态
 */
export function cacheInfo() {
  return request({ url: '/esg/cache-info', method: 'get' })
}

// ===================== Svensson 曲线 =====================

/**
 * <p>分页查询利率曲线列表</p>
 *
 * @param {Object} [params] - { curveDate, source, page, size }
 * @returns {Promise<Object>} { items, total }
 */
export function listCurves(params) {
  return request({ url: '/esg/curves', method: 'get', params })
}

/**
 * <p>查询所有可用曲线来源 (source 下拉)</p>
 *
 * @returns {Promise<string[]>} 来源列表
 */
export function curveSources() {
  return request({ url: '/esg/curves/sources', method: 'get' })
}

/**
 * <p>查询某日某来源的利率曲线</p>
 *
 * @param {string} curveDate - 曲线日期 yyyy-MM-dd
 * @param {string} source - 数据来源 (例如: WIND/中债)
 * @returns {Promise<Object>} 曲线详情 (含 β0..β3, λ1, λ2)
 */
export function getCurve(curveDate, source) {
  return request({ url: `/esg/curves/${curveDate}`, method: 'get', params: { source } })
}

// ===================== Run 历史 =====================

/**
 * <p>查询全 Run 历史 (跨方案)</p>
 *
 * @param {Object} [params] - { schemeId, runType, status, page, size }
 * @returns {Promise<Object>} { items, total }
 */
export function listAllRuns(params) {
  return request({ url: '/esg/runs', method: 'get', params })
}

/**
 * <p>查询 Run 详情</p>
 *
 * @param {number|string} id - Run ID
 * @returns {Promise<Object>} Run 详情
 */
export function getRun(id) {
  return request({ url: `/esg/runs/${id}`, method: 'get' })
}




// ===================== 曲线点值 =====================
/**
 * <p>按期限数组查询某日的即期点值 (中债曲线, SPOT 口径)</p>
 *
 * @param {string} curveDate - 曲线日 yyyy-MM-dd
 * @param {Object} data - { source?, tenors: [1,3,6,...] }
 * @returns {Promise<Object>} { items: [{ curveType, tenorsMonths, ratesPct, ratesDecimal, pointRows }] }
 */
export function curveSpotRates(curveDate, data) {
  return request({ url: `/esg/curves/${curveDate}/rates`, method: 'post', data })
}

// ===================== ESG 场景工厂 · 桥接层 =====================
/**
 * @file ESG 场景工厂桥接 API
 * @desc 对应后端 com.prcp.business.esg.controller.EsgBridgeController
 *       桥接 citideepalm HJM 引擎生成情景包, 并提供 PCA 因子与利率情景四视图分析
 */

/**
 * <p>生成情景包 (桥接 citideepalm HJM)</p>
 *
 * @param {Object} data - { source, start_date, end_date, n_scenarios, seed, initial_date }
 * @param {number|string} [schemeId] - 关联方案 ID (留痕用)
 * @returns {Promise<Object>} { package_id, package_code, shape, duration_ms, metadata }
 */
export function generatePackage(data, schemeId) {
  return request({
    url: '/esg-bridge/generate',
    method: 'post',
    params: schemeId ? { scheme_id: schemeId } : {},
    data
  })
}

/**
 * <p>下载情景包 (CSV 明细 / NPZ 数值包)</p>
 *
 * @param {number|string} packageId - 情景包 ID
 * @param {string} format - csv | npz
 * @param {number} [scenarios] - 只导前 N 个情景 (不传 = 全部)
 * @param {string} [months] - 只导指定月份索引, 逗号分隔
 * @returns {Promise<Blob>} 文件二进制
 */
export function downloadPackage(packageId, format, scenarios, months) {
  const params = { format: format || 'csv' }
  if (scenarios) params.scenarios = scenarios
  if (months) params.months = months
  return request({
    url: `/esg-bridge/packages/${packageId}/download`,
    method: 'get',
    params,
    responseType: 'blob',
    // 下载不走全局 30s 超时 —— 全量 CSV 约 12MB / 生成数秒, 传输在弱网下可能超 30s,
    // 超时会被拦截器判成失败。置 0 表示不限时, 由 nginx proxy_read_timeout(120s) 兜底。
    timeout: 0
  })
}

/**
 * <p>情景包列表</p>
 *
 * @param {Object} [params={}] - { keyword, status, limit }
 * @returns {Promise<Object>} { items, total }
 */
export function listPackages(params = {}) {
  return request({ url: '/esg-bridge/packages', method: 'get', params })
}

/**
 * <p>情景包详情 (含 metadata 口径声明)</p>
 *
 * @param {number|string} id - 情景包 ID
 * @returns {Promise<Object>} 详情
 */
export function getPackage(id) {
  return request({ url: `/esg-bridge/packages/${id}`, method: 'get' })
}

/**
 * <p>PCA 因子 (3 主成分 × 180 期限载荷 + 中心路径)</p>
 *
 * @param {number|string} id - 情景包 ID
 * @returns {Promise<Object>} { factors, mean_curve }
 */
export function getPackagePca(id) {
  return request({ url: `/esg-bridge/packages/${id}/pca`, method: 'get' })
}

/**
 * <p>利率情景四视图分析</p>
 *
 * @param {number|string} id - 情景包 ID
 * @param {Object} [params={}] - { curve_limit, month, scenario }
 * @returns {Promise<Object>} { curve_family, quantile_band, term_structure, factor_series }
 */
export function getPackageScenarios(id, params = {}) {
  return request({ url: `/esg-bridge/packages/${id}/scenarios`, method: 'get', params })
}
