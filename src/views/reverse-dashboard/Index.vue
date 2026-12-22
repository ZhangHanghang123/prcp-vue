<template>
  <div class="rdash-page" v-loading="loading">
    <!-- 顶部筛选 -->
    <el-card class="filter-card" shadow="never">
      <el-form :inline="true" size="small">
        <el-form-item label="组合方案">
          <el-select v-model="filters.scheme_code" filterable style="width:240px" @change="onSchemeChange">
            <el-option v-for="s in options.schemes || []" :key="s.scheme_code"
                       :label="`${s.scheme_code} - ${s.scheme_name}`" :value="s.scheme_code" />
          </el-select>
        </el-form-item>
        <el-form-item label="Run">
          <el-select v-model="filters.run_id" style="width:160px" @change="loadSnapshot">
            <el-option v-for="r in runItems" :key="r.run_id"
                       :label="`#${r.run_id} (${r.status})`" :value="r.run_id">
              <span style="float:left">#{{ r.run_id }}</span>
              <el-tag size="mini" :type="r.status==='SUCCESS'?'success':'danger'" style="float:right;margin-top:3px">{{ r.status }}</el-tag>
            </el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="月份">
          <el-select v-model="filters.date_offset" style="width:120px" @change="loadSnapshot">
            <el-option v-for="d in dateItems" :key="d.date_offset"
                       :label="`M${d.date_offset} (${d.data_date})`" :value="d.date_offset" />
          </el-select>
        </el-form-item>
        <el-form-item label="余额口径">
          <el-select v-model="balanceMode" style="width:150px" @change="renderCategoryChart">
            <el-option label="基准日当前余额" value="base" />
            <el-option label="当月预测余额" value="forecast" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button icon="el-icon-refresh" @click="loadSnapshot">刷新</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 4 个 KPI 卡 -->
    <el-row :gutter="12" class="kpi-row">
      <el-col :span="6">
        <el-card shadow="never" class="kpi-card">
          <div class="kpi-label">总节点数 / 有指标</div>
          <div class="kpi-value">{{ kpi.total_nodes || 0 }} <span class="kpi-sub">/ {{ kpi.with_metrics || 0 }}</span></div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="kpi-card asset">
          <div class="kpi-label">资产总额 (¥)</div>
          <div class="kpi-value">{{ fmtMoney(kpi.asset_total) }}</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="kpi-card liab">
          <div class="kpi-label">负债总额 (¥)</div>
          <div class="kpi-value">{{ fmtMoney(kpi.liability_total) }}</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="kpi-card equity">
          <div class="kpi-label">权益总额 (¥)</div>
          <div class="kpi-value">{{ fmtMoney(kpi.equity_total) }}</div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 可展示指标卡（按指标定义动态渲染 + 齿轮多选） -->
    <div class="metrics-head">
      <span class="metrics-title">指标概览</span>
      <span class="metrics-count">已选 {{ selectedMetrics.length }} / 共 {{ availableMetrics.length }}</span>
      <span class="metrics-picker">
        <el-popover placement="bottom-end" width="340" trigger="click" popper-class="metric-picker-popper">
          <div class="picker-box">
            <div class="picker-toolbar">
              <el-button type="text" size="mini" @click="selectAllMetrics">全选</el-button>
              <el-button type="text" size="mini" @click="invertMetrics">反选</el-button>
              <el-button type="text" size="mini" @click="resetMetrics">恢复默认</el-button>
              <span class="picker-counter">已选 {{ selectedMetrics.length }} / {{ availableMetrics.length }}</span>
            </div>
            <div v-for="g in metricGroups" :key="g.key" class="picker-group">
              <div class="picker-group-label">{{ g.label }}</div>
              <label v-for="m in g.items" :key="m.kpi_code" class="picker-item">
                <el-checkbox
                  :value="selectedMetrics.includes(m.kpi_code)"
                  @change="toggleMetric(m.kpi_code)" />
                <span class="picker-item-name">{{ m.label }}</span>
                <el-tag v-if="!m.is_scored" size="mini" type="info" class="picker-item-tag">不评分</el-tag>
                <span class="picker-item-value">{{ formatMetricValue(m).text }}{{ formatMetricValue(m).suffix }}</span>
              </label>
            </div>
            <div v-if="availableMetrics.length === 0" class="picker-empty">暂无指标定义</div>
          </div>
          <el-button slot="reference" size="mini" type="text" icon="el-icon-setting" title="选择展示指标"></el-button>
        </el-popover>
      </span>
    </div>

    <el-row :gutter="12" class="kpi-row" v-if="availableMetrics.length > 0">
      <el-col :span="4" v-for="m in shownMetrics" :key="m.kpi_code">
        <el-card shadow="never" class="kpi-card mini" :body-style="{padding:'8px 12px'}">
          <div class="kpi-label" :title="m.desc || m.label">
            {{ m.label }}
            <i v-if="arrowOf(m)" :class="arrowOf(m).cls" class="metric-arrow"></i>
            <el-tag v-if="m.is_scored && m.score != null" size="mini" class="metric-score"
                    :type="scoreTagType(m.score)" :title="m.segment_desc || ''">{{ fmtNum(m.score) }}/500</el-tag>
          </div>
          <div class="kpi-value small" :style="{ color: m.color || '#409eff' }">
            {{ formatMetricValue(m).text }}<span class="metric-suffix">{{ formatMetricValue(m).suffix }}</span>
          </div>
          <div class="metric-compare" v-if="compareOf(m)">
            基期 <span>{{ compareOf(m).baseText }}</span>
            <b :style="{ color: compareOf(m).color }">{{ compareOf(m).diffText }}</b>
          </div>
        </el-card>
      </el-col>
    </el-row>
    <el-card shadow="never" v-else class="kpi-empty">
      <div class="empty-alert"><i class="el-icon-info"></i>暂无可展示指标（请检查指标方案配置）</div>
    </el-card>

    <!-- 趋势图 + 大类分布 -->
    <el-row :gutter="12" class="chart-row">
      <el-col :span="16">
        <el-card shadow="never">
          <div slot="header" class="chart-header">
            <span>📈 24 月 5 指标趋势</span>
            <span class="muted">{{ dataDate }} | 共 {{ trend.months.length }} 月</span>
          </div>
          <div ref="trendChart" class="chart-area"></div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="never">
          <div slot="header" class="chart-header">
            <span>📊 {{ balanceMode === 'base' ? '当前余额分布' : '预测余额分布' }}</span>
            <span class="muted">
              {{ balanceMode === 'base' ? '基准日 ' + (categoryDist.balance_date || '-') : '预测月 ' + (categoryDist.forecast_date || '-') }}
            </span>
          </div>
          <div ref="catChart" class="chart-area"></div>
        </el-card>
      </el-col>
    </el-row>

      </div>
</template>

<script>
import * as echarts from 'echarts'
import { reverseDashboardApi } from '@/api/reverse-dashboard'

/**
 * @file 反算仪表盘 (独立页)
 * @desc 反算结果独立仪表盘, 4 个区域:
 *         1) 筛选条 (组合方案 / Run / 月份)
 *         2) 4 个 KPI 卡 (总节点/资产/负债/权益)
 *         3) 5 指标 min/max/avg 卡 (ROE/CET1/LCR/NSFR/DELTA_EVE)
 *         4) 双栏: 24 月 5 指标趋势 (折线) + 大类分布 (饼图)
 *
 * @author zhanghh
 * @since 2026-10-09
 *
 * 关联 API:
 *   GET  /reverse-dashboard/options                          - 方案 + 默认 run/月
 *   GET  /reverse-dashboard/runs?scheme_code=                - run 列表
 *   GET  /reverse-dashboard/dates?scheme_code=&run_id=       - 月份列表
 *   GET  /reverse-dashboard/snapshot?scheme_code=&run_id=&date_offset= - 全量快照
 *
 * 关联组件: 无
 * 关联路由: /reverse-dashboard (group: 反算仪表盘)
 */
export default {
  name: 'ReverseDashboard',
  data() {
    return {
      loading: false,
      loadingMatrix: false,
      options: {},
      filters: { scheme_code: '', run_id: null, date_offset: 1 },
      runItems: [],
      dateItems: [],
      snapshot: null,
      metricTypes: ['ROE', 'CET1', 'LCR', 'NSFR', 'DELTA_EVE'],
      // 指标多选结果（按方案持久化到 localStorage）
      selectedMetrics: [],
      thresholds: {},
      trendChart: null,
      catChart: null,
      balanceMode: 'base'
    }
  },
  computed: {
    kpi() { return this.snapshot ? this.snapshot.kpi : {} },
    trend() { return this.snapshot ? this.snapshot.trend : { months: [] } },
    categoryDist() { return this.snapshot ? this.snapshot.category_distribution : { by_count: {}, by_balance: {} } },
    dataDate() { return this.snapshot ? this.snapshot.data_date : '' },
    /** 后端下发的可展示指标清单 */
    availableMetrics() { return (this.snapshot && this.snapshot.available_metrics) || [] },
    /** 默认选中清单 */
    defaultSelected() {
      const def = (this.snapshot && this.snapshot.default_selected) || null
      if (def && def.length) return def
      return this.availableMetrics.slice(0, 8).map(m => m.kpi_code)
    },
    /** 当前选中的指标对象 */
    shownMetrics() {
      return this.availableMetrics.filter(m => this.selectedMetrics.includes(m.kpi_code))
    },
    /** 按 display_group 分组（BS 资产负债类 / REG 监管指标） */
    metricGroups() {
      const labelMap = { BS: '资产负债类', REG: '监管指标' }
      const order = ['BS', 'REG']
      const groups = {}
      this.availableMetrics.forEach(m => {
        const g = m.display_group || 'REG'
        if (!groups[g]) groups[g] = []
        groups[g].push(m)
      })
      const keys = Object.keys(groups).sort((a, b) => {
        const ia = order.indexOf(a), ib = order.indexOf(b)
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
      })
      return keys.map(k => ({ key: k, label: labelMap[k] || k, items: groups[k] }))
    }
  },
  watch: {
    snapshot() {
      // 指标清单就绪后初始化多选状态（localStorage 优先，回落后端默认）
      this.initSelectedMetrics()
      this.$nextTick(() => { this.renderCharts() })
    }
  },
  mounted() {
    this.loadOptions()
  },
  beforeDestroy() {
    if (this.trendChart) this.trendChart.dispose()
    if (this.catChart) this.catChart.dispose()
  },
  methods: {
    /**
     * <p>金额格式化 (zh-CN 千分位 + 最多 2 位小数)</p>
     *
     * @param {number} v 金额
     * @returns {string} 格式化字符串
     */
    fmtMoney(v) {
      if (v == null) return '-'
      const n = Number(v)
      return n.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
    },
    /**
     * <p>数值格式化 (整数不补零, 其他保 p 位小数)</p>
     *
     * @param {number} v 数值
     * @param {number} [p] 小数位数 (传了就用 toFixed)
     * @returns {string} 格式化字符串
     */
    fmtNum(v, p) {
      if (v == null) return '-'
      const n = Number(v)
      if (p != null) return n.toFixed(p)
      return Number.isInteger(n) ? n.toString() : n.toFixed(2)
    },
    /**
     * <p>大类 key → Element UI tag 类型</p>
     *
     * @param {string} c 大类 key
     * @returns {string} tag 类型
     */
    catType(c) {
      return { ASSET: 'success', LIABILITY: 'warning', EQUITY: 'info', OFF_BALANCE: '' }[c] || ''
    },
    /**
     * <p>根据阈值判断指标状态 (success/warning/danger/info)</p>
     *
     * @param {string} m 指标 key (ROE/CET1/LCR/NSFR/DELTA_EVE)
     * @param {number} v 当前值
     * @returns {string} tag 类型
     */
    metricStatusType(m, v) {
      if (v == null) return 'info'
      const n = Number(v)
      const thr = this.thresholds[m]
      if (!thr) return 'info'
      if (thr.min !== undefined && n < thr.min) return n < thr.min * 0.9 ? 'danger' : 'warning'
      if (thr.max_abs !== undefined && Math.abs(n) > thr.max_abs) return Math.abs(n) > thr.max_abs * 1.2 ? 'danger' : 'warning'
      return 'success'
    },
    /**
     * <p>按 value_kind 格式化指标值 — 对位 Python formatMetricValue</p>
     *
     * <p>AMOUNT  → 金额（元），自动进位到 万/亿
     * PERCENT → 已是百分数（如 ROE 12.72）
     * RATE    → 小数比率（如贷款利率 0.0389）</p>
     *
     * @param {object} m 指标对象
     * @returns {{text: string, suffix: string}}
     */
    formatMetricValue(m) {
      if (!m || m.value == null) return { text: '-', suffix: '' }
      const v = Number(m.value)
      const kind = (m.value_kind || '').toUpperCase()
      if (kind === 'AMOUNT') return { text: this.fmtMoneyShort(v), suffix: '' }
      if (kind === 'RATE') return { text: (v * 100).toFixed(2), suffix: '%' }
      if (kind === 'PERCENT') return { text: v.toFixed(2), suffix: '%' }
      return { text: v.toFixed(2), suffix: m.unit || '' }
    },
    /**
     * <p>金额紧凑格式化 (自动进位到 万/亿) — 对位 Python fmtMoney</p>
     *
     * @param {number} v 金额
     * @returns {string}
     */
    fmtMoneyShort(v) {
      if (v == null) return '-'
      const n = Number(v)
      if (!isFinite(n)) return '-'
      const a = Math.abs(n)
      if (a >= 1e8) return (n / 1e8).toFixed(2) + ' 亿'
      if (a >= 1e4) return (n / 1e4).toFixed(2) + ' 万'
      return n.toFixed(2)
    },
    /**
     * <p>达标箭头 — 对位 Python MetricCard 的 arrow 逻辑</p>
     *
     * <p>仅对「有阈值 + 有方向」的指标显示；higher_is_better=true → 越高越好。</p>
     *
     * @param {object} m 指标对象
     * @returns {object|null} {cls, tip}
     */
    arrowOf(m) {
      if (!m || m.value == null) return null
      const v = Number(m.value)
      const direction = m.higher_is_better === true ? 'higher'
        : (m.higher_is_better === false ? 'lower' : 'none')
      if (direction === 'none') return null
      const isRate = (m.value_kind || '').toUpperCase() === 'RATE'
      const thrMin = m.threshold_min == null ? null
        : (isRate ? Number(m.threshold_min) * 100 : Number(m.threshold_min))
      const thrMax = m.threshold_max == null ? null
        : (isRate ? Number(m.threshold_max) * 100 : Number(m.threshold_max))
      if (direction === 'higher') {
        if (thrMin == null) return null
        if (v < thrMin) return { cls: 'arrow-down bad', tip: '低于阈值 ' + thrMin.toFixed(2) }
        return { cls: 'arrow-up good', tip: '达标 (≥ ' + thrMin.toFixed(2) + ')' }
      }
      if (thrMax == null) return null
      if (v > thrMax) return { cls: 'arrow-up bad', tip: '超过上限 ' + thrMax.toFixed(2) }
      return { cls: 'arrow-down good', tip: '达标 (≤ ' + thrMax.toFixed(2) + ')' }
    },
    /**
     * <p>评分标签颜色 — 对位 Python MetricCard 的 scoreTag 颜色档</p>
     *
     * @param {number} sc 评分 (0-500)
     * @returns {string} Element tag 类型
     */
    scoreTagType(sc) {
      const n = Number(sc)
      if (n >= 480) return 'success'
      if (n >= 300) return 'info'
      if (n >= 150) return 'warning'
      if (n > 0) return 'danger'
      return 'info'
    },
    /**
     * <p>基期对比项 — 对位 Python CompareTag</p>
     *
     * @param {object} m 指标对象
     * @returns {object|null} {baseText, diffText, color}
     */
    compareOf(m) {
      if (!m || m.value == null || m.base_value == null) return null
      const cur = Number(m.value)
      const base = Number(m.base_value)
      const diff = cur - base
      const isAmount = (m.value_kind || '').toUpperCase() === 'AMOUNT'
      const diffText = isAmount
        ? (base !== 0 ? ((diff >= 0 ? '+' : '') + ((diff / Math.abs(base)) * 100).toFixed(2) + '%') : '-')
        : ((diff >= 0 ? '+' : '') + diff.toFixed(2) + 'pp')
      const baseText = isAmount ? this.fmtMoneyShort(base) : base.toFixed(2) + '%'
      const direction = m.higher_is_better === true ? 'higher'
        : (m.higher_is_better === false ? 'lower' : 'none')
      let color = '#909399'
      if (direction === 'higher') color = diff > 0 ? '#67c23a' : (diff < 0 ? '#f56c6c' : '#909399')
      else if (direction === 'lower') color = diff < 0 ? '#67c23a' : (diff > 0 ? '#f56c6c' : '#909399')
      else color = diff > 0 ? '#409eff' : (diff < 0 ? '#e6a23c' : '#909399')
      return { baseText, diffText, color }
    },
    /**
     * <p>初始化指标多选状态 — localStorage 优先，回落后端默认</p>
     *
     * <p>localStorage key 按方案隔离：prcp_kpi_selected_&lt;scheme_code&gt;</p>
     */
    initSelectedMetrics() {
      const all = this.availableMetrics
      if (!all || all.length === 0) return
      const def = this.defaultSelected
      const key = 'prcp_kpi_selected_' + (this.filters.scheme_code || '')
      let next = null
      try {
        const saved = localStorage.getItem(key)
        if (saved) {
          const arr = JSON.parse(saved)
          if (Array.isArray(arr)) {
            // 过滤掉已不存在的指标（指标定义被删除的情况）
            const valid = arr.filter(c => all.some(m => m.kpi_code === c))
            next = valid.length ? valid : def
          }
        }
      } catch (e) { /* localStorage 不可用时退回默认 */ }
      this.selectedMetrics = next || def
    },
    /**
     * <p>切换单个指标的选中状态</p>
     *
     * @param {string} code 指标编码
     */
    toggleMetric(code) {
      const next = this.selectedMetrics.includes(code)
        ? this.selectedMetrics.filter(c => c !== code)
        : this.selectedMetrics.concat([code])
      this.applySelected(next)
    },
    /** 全选 */
    selectAllMetrics() {
      this.applySelected(this.availableMetrics.map(m => m.kpi_code))
    },
    /** 反选 */
    invertMetrics() {
      this.applySelected(this.availableMetrics
        .map(m => m.kpi_code)
        .filter(c => !this.selectedMetrics.includes(c)))
    },
    /** 恢复默认 */
    resetMetrics() {
      this.applySelected(this.defaultSelected.slice())
    },
    /**
     * <p>应用新的选中集合并持久化</p>
     *
     * @param {string[]} next 新的指标编码数组
     */
    applySelected(next) {
      this.selectedMetrics = next
      try {
        localStorage.setItem(
          'prcp_kpi_selected_' + (this.filters.scheme_code || ''),
          JSON.stringify(next))
      } catch (e) { /* 忽略持久化失败 */ }
    },
    /** 加载方案/Run/月 默认值, 并自动触发 loadSnapshot */
    async loadOptions() {
      try {
        const r = await reverseDashboardApi.options()
        this.options = r.data || r
        const def = this.options.default || {}
        if (def.scheme_code) this.filters.scheme_code = def.scheme_code
        await this.loadRuns()
        if (def.run_id) this.filters.run_id = def.run_id
        await this.loadDates()
        if (def.date_offset) this.filters.date_offset = def.date_offset
        this.loadSnapshot()
      } catch (e) {
        this.$message.error('加载选项失败：' + (e.message || ''))
      }
    },
    /** 加载当前方案的 run 列表 */
    async loadRuns() {
      try {
        const r = await reverseDashboardApi.runs(this.filters.scheme_code)
        this.runItems = (r.data && r.data.items) || r.items || []
        if (this.runItems.length > 0 && this.filters.run_id == null) {
          this.filters.run_id = this.runItems[0].run_id
        }
      } catch (e) { this.runItems = [] }
    },
    /** 加载当前 run 的月份列表 */
    async loadDates() {
      try {
        const r = await reverseDashboardApi.dates(this.filters.scheme_code, this.filters.run_id)
        this.dateItems = (r.data && r.data.items) || r.items || []
      } catch (e) { this.dateItems = [] }
    },
    /** 方案切换 — 重置 run_id + date_offset, 重新加载 */
    async onSchemeChange() {
      this.filters.run_id = null
      this.filters.date_offset = 1
      // 切换方案后指标多选按新方案的 localStorage 重新初始化
      this.selectedMetrics = []
      await this.loadRuns()
      if (this.filters.run_id) await this.loadDates()
      this.loadSnapshot()
    },
    /** 加载全量快照 */
    async loadSnapshot() {
      this.loading = true
      try {
        const r = await reverseDashboardApi.snapshot(this.filters)
        this.snapshot = r.data || r
        this.thresholds = this.snapshot.thresholds || {}
      } catch (e) {
        this.$message.error('加载快照失败：' + ((e.response && e.response.data && e.response.data.msg) || e.message))
        this.snapshot = null
      } finally { this.loading = false }
    },
    /** 重渲染两个图表 */
    renderCharts() {
      this.renderTrendChart()
      this.renderCategoryChart()
    },
    /** 渲染 24 月 5 指标趋势折线图 */
    renderTrendChart() {
      if (!this.trend || !this.trend.months || this.trend.months.length === 0) return
      if (!this.trendChart) this.trendChart = echarts.init(this.$refs.trendChart)
      const colors = { ROE: '#67c23a', CET1: '#409eff', LCR: '#e6a23c', NSFR: '#9b59b6', DELTA_EVE: '#f56c6c' }
      const series = this.metricTypes.map(m => ({
        name: m, type: 'line', smooth: true,
        data: this.trend[m] || [],
        itemStyle: { color: colors[m] },
        connectNulls: true
      }))
      this.trendChart.setOption({
        tooltip: { trigger: 'axis' },
        legend: { top: 0 },
        grid: { top: 40, left: 50, right: 30, bottom: 40 },
        xAxis: { type: 'category', data: this.trend.months, axisLabel: { rotate: 45, fontSize: 10 } },
        yAxis: { type: 'value' },
        series
      })
    },
    /** 渲染大类余额分布环形饼图 (口径随 balanceMode 切换) */
    renderCategoryChart() {
      if (!this.categoryDist) return
      if (!this.catChart) this.catChart = echarts.init(this.$refs.catChart)
      const isBase = this.balanceMode === 'base'
      const dist = (isBase ? this.categoryDist.by_balance : this.categoryDist.by_balance_forecast) || {}
      const bDate = isBase ? this.categoryDist.balance_date : this.categoryDist.forecast_date
      const label = isBase ? '当前余额' : '预测余额'
      const data = Object.entries(dist).filter(([k, v]) => v !== 0).map(([k, v]) => ({ name: k, value: v }))
      this.catChart.setOption({
        tooltip: {
          trigger: 'item',
          formatter: (p) => `${p.name}<br/>${label}：¥${Number(p.value).toLocaleString()}<br/>占比：${p.percent}%${bDate ? `<br/>${isBase ? '基准日' : '预测月'}：${bDate}` : ''}`
        },
        legend: { bottom: 0 },
        series: [{
          type: 'pie', radius: ['40%', '70%'], avoidLabelOverlap: true,
          data,
          label: { formatter: '{b}\n{d}%' },
          emphasis: { itemStyle: { shadowBlur: 10, shadowOffsetX: 0, shadowColor: 'rgba(0, 0, 0, 0.5)' } }
        }]
      }, true)
    }
  }
}
</script>

<style scoped>
.rdash-page { padding: 12px; }
.filter-card { margin-bottom: 12px; }
.kpi-row { margin-bottom: 12px; }
.chart-row { margin-bottom: 12px; }
.kpi-card { padding: 4px 0; }
.kpi-label { font-size: 12px; color: #909399; }
.kpi-value { font-size: 24px; font-weight: bold; margin-top: 4px; }
.kpi-value.small { font-size: 18px; }
.kpi-sub { font-size: 12px; color: #909399; font-weight: normal; }
.kpi-card.asset .kpi-value { color: #67c23a; }
.kpi-card.liab .kpi-value { color: #e6a23c; }
.kpi-card.equity .kpi-value { color: #409eff; }
.metric-sub { font-size: 10px; color: #909399; margin-left: 4px; }
.metric-range { font-size: 11px; color: #909399; display: flex; justify-content: space-between; margin-top: 4px; }
/* 指标概览标题栏 */
.metrics-head { display: flex; align-items: center; margin-bottom: 8px; }
.metrics-title { font-size: 13px; font-weight: 600; color: #303133; }
.metrics-count { font-size: 11px; color: #909399; margin-left: 10px; }
.metrics-picker { margin-left: auto; }
/* 指标卡 */
.metric-arrow { margin-left: 4px; font-size: 12px; }
.metric-arrow.good { color: #67c23a; }
.metric-arrow.bad { color: #f56c6c; }
.metric-score { margin-left: 6px; font-weight: 600; }
.metric-suffix { font-size: 12px; margin-left: 1px; }
.metric-compare { font-size: 11px; color: #909399; margin-top: 2px; }
.metric-compare b { margin-left: 6px; }
.kpi-empty { margin-bottom: 12px; }
/* 齿轮选择器 */
.picker-box { max-height: 420px; overflow: auto; }
.picker-toolbar { display: flex; align-items: center; gap: 4px; padding-bottom: 8px; border-bottom: 1px solid #ebeef5; }
.picker-counter { margin-left: auto; font-size: 11px; color: #909399; }
.picker-group { margin-top: 10px; }
.picker-group-label { font-size: 11px; color: #909399; margin-bottom: 4px; }
.picker-item { display: flex; align-items: center; gap: 8px; padding: 3px 0; cursor: pointer; font-size: 12.5px; }
.picker-item-name { flex: 1; color: #303133; }
.picker-item-tag { font-size: 10px; line-height: 14px; }
.picker-item-value { color: #909399; font-size: 11px; font-family: monospace; min-width: 62px; text-align: right; }
.picker-empty { padding: 20px; text-align: center; color: #909399; font-size: 12px; }
.chart-area { width: 100%; min-height: 340px; }
.chart-header { display: flex; justify-content: space-between; align-items: center; }
.chart-header .muted { font-size: 12px; color: #909399; }
.matrix-card { margin-top: 12px; }
.empty-alert { padding: 40px; text-align: center; color: #67c23a; font-size: 14px; }
.empty-alert i { font-size: 24px; margin-right: 8px; }
.alert-msg { font-size: 11px; color: #606266; margin-left: 4px; }
</style>