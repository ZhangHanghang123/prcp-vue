<template>
  <div class="page-wrap">
    <el-card shadow="never" class="header-card">
      <div class="page-title">
        <i class="el-icon-money" style="color: #13c2c2"></i>
        <span>运营成本补录</span>
        <el-tag type="success" size="small" effect="plain" style="margin-left: 8px">计量参数补录</el-tag>
        <span class="sub">月份 × 运营成本值 × 运营成本比例</span>
      </div>
      <div class="page-actions">
        <el-button type="primary" icon="el-icon-plus" size="small" @click="onAdd">新增记录</el-button>
      </div>
    </el-card>

    <!-- 生效提示 -->
    <el-alert
      title="参数修改后需重新训练模型后生效"
      type="warning"
      :closable="false"
      show-icon
      class="effective-alert"
    />

    <!-- 5-stat 行 -->
    <el-row :gutter="12" class="stat-row">
      <el-col :span="4">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label"><i class="el-icon-document"></i> 记录总数</div>
          <div class="stat-value" style="color: #13c2c2">{{ summary.count || 0 }}</div>
        </el-card>
      </el-col>
      <el-col :span="5">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label"><i class="el-icon-upload"></i> 运营成本合计</div>
          <div class="stat-value" style="color: #fa8c16">{{ fmtYi(summary.totalOperatingCost) }}</div>
        </el-card>
      </el-col>
      <el-col :span="5">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label"><i class="el-icon-download"></i> 月均运营成本</div>
          <div class="stat-value" style="color: #fa8c16">{{ fmtYi(summary.avgOperatingCost) }}</div>
        </el-card>
      </el-col>
      <el-col :span="5">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label"><i class="el-icon-odometer"></i> 平均成本比例</div>
          <div class="stat-value" style="color: #52c41a">{{ fmtPct(summary.avgRatio) }}</div>
        </el-card>
      </el-col>
      <el-col :span="5">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label"><i class="el-icon-date"></i> 覆盖月份数</div>
          <div class="stat-value" style="color: #165dff">{{ summary.monthCount || 0 }} <small>个月</small></div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 筛选 -->
    <el-card shadow="never" class="filter-card">
      <el-form :inline="true" size="small" @submit.native.prevent>
        <el-form-item label="方案">
          <el-select v-model="filterSchemeCode" placeholder="全部方案" filterable clearable
                     style="width: 240px" @change="loadList">
            <el-option v-for="s in schemes" :key="s.schemeCode"
                       :label="`${s.schemeCode} | ${s.schemeName}`" :value="s.schemeCode" />
          </el-select>
        </el-form-item>
        <el-form-item label="起始月份">
          <el-date-picker v-model="filterStartMonth" type="month" placeholder="起始月份"
                          value-format="yyyy-MM" style="width: 150px" @change="loadList" />
        </el-form-item>
        <el-form-item label="结束月份">
          <el-date-picker v-model="filterEndMonth" type="month" placeholder="结束月份"
                          value-format="yyyy-MM" style="width: 150px" @change="loadList" />
        </el-form-item>
        <el-form-item label="关键字">
          <el-input v-model="keyword" placeholder="方案编码 / 备注"
                    clearable style="width: 240px" @keyup.enter.native="loadList" @clear="loadList" />
        </el-form-item>
        <el-form-item>
          <el-button icon="el-icon-search" @click="loadList">查询</el-button>
          <el-button icon="el-icon-refresh-left" @click="onReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 说明 alert -->
    <el-alert type="info" :closable="false" show-icon class="info-alert"
              title="字段口径与引擎消费说明">
      <template slot="title">
        <span>字段口径与引擎消费说明</span>
      </template>
      <div slot="default" class="alert-body">
        每条记录 ID = <code>{'{scheme_code}_{YYYYMM}'}</code>，例如 <code>GLOBAL_202601</code>；
        同一方案同一月份唯一（再次新增会提示已存在，请改用编辑）。
        <br>
        <strong style="color:#13c2c2">运营成本值</strong>：当月运营成本绝对额（元），页面按<strong>亿元</strong>展示，
        表内以元存储（DECIMAL(20,4)）。
        <strong style="color:#fa8c16">运营成本比例</strong>：小数存储（0.05 = 5%），
        基数口径（占营业收入 / 占资产）待业务确认后固化到字段注释。
        <br>
        <span style="color:#d25f00">
          <strong>引擎消费提示</strong>：citideepalm 的 <code>operating_cost()</code> 当前仅接受固定月额
          <code>{'{"monthly_total": x}'}</code>（严格校验键集合，month 参数只做非负校验），尚不能直接消费本表的按月序列；
          现阶段本表为运营成本口径的<strong>补录与留痕</strong>，接入引擎需扩展其
          <code>transitions.operating_cost</code> 接口。
        </span>
      </div>
    </el-alert>

    <!-- 表格 -->
    <el-table :data="records" v-loading="loading" border stripe size="small"
              :height="tableHeight" empty-text="暂无运营成本补录记录">
      <el-table-column label="月份" width="110" fixed align="center">
        <template slot-scope="{ row }">
          <el-tag size="mini" type="primary">{{ (row.periodMonth || '').slice(0, 7) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="方案" width="200">
        <template slot-scope="{ row }">
          <el-tag size="mini" :type="row.schemeCode === 'GLOBAL' ? 'info' : ''">{{ row.schemeCode }}</el-tag>
          <span v-if="row.schemeName && row.schemeCode !== 'GLOBAL'"
                style="color: #909399; margin-left: 6px">{{ row.schemeName }}</span>
        </template>
      </el-table-column>
      <el-table-column label="运营成本值" width="150" align="right">
        <template slot-scope="{ row }">
          <span style="font-weight: 500">{{ fmtYi(row.operatingCost) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="运营成本比例" width="130" align="right">
        <template slot-scope="{ row }">
          <span v-if="row.operatingCostRatio != null">{{ fmtPct(row.operatingCostRatio) }}</span>
          <span v-else style="color: #c0c4cc">-</span>
        </template>
      </el-table-column>
      <el-table-column label="备注" prop="remark" min-width="200" show-overflow-tooltip>
        <template slot-scope="{ row }">
          <span v-if="row.remark">{{ row.remark }}</span>
          <span v-else style="color: #c0c4cc">-</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="90" align="center">
        <template slot-scope="{ row }">
          <el-tag size="mini" :type="row.status === 'ACTIVE' ? 'success' : 'info'">
            {{ row.status === 'ACTIVE' ? '启用' : row.status }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="更新时间" width="160">
        <template slot-scope="{ row }">{{ fmtTime(row.updatedAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="120" fixed="right" align="center">
        <template slot-scope="{ row }">
          <el-button size="mini" icon="el-icon-edit" @click="onEdit(row)">编辑</el-button>
          <el-button size="mini" type="danger" icon="el-icon-delete" @click="onDelete(row)"></el-button>
        </template>
      </el-table-column>
    </el-table>

    <!-- 新增/编辑弹窗 -->
    <el-dialog :title="dlg.id ? '编辑运营成本补录' : '新增运营成本补录'"
               :visible.sync="dlg.show" width="620px" :close-on-click-modal="false"
               @closed="onDlgClosed">
      <el-form :model="dlg" :rules="rules" ref="form" label-width="140px" size="small">
        <el-form-item label="月份" prop="periodMonth">
          <el-date-picker v-model="dlg.periodMonth" type="month" placeholder="选择月份"
                          value-format="yyyy-MM" :disabled="!!dlg.id" style="width: 100%" />
        </el-form-item>
        <el-form-item label="方案" prop="schemeCode">
          <el-select v-model="dlg.schemeCode" :disabled="!!dlg.id" style="width: 100%">
            <el-option v-for="s in schemes" :key="s.schemeCode"
                       :label="`${s.schemeCode} | ${s.schemeName}`" :value="s.schemeCode" />
          </el-select>
        </el-form-item>
        <el-form-item label="运营成本值（万元）" prop="operatingCostWan">
          <el-input-number v-model="dlg.operatingCostWan" :min="0" :step="100"
                           :precision="4" controls-position="right" style="width: 100%" />
        </el-form-item>
        <el-form-item label="运营成本比例（%）">
          <el-input-number v-model="dlg.operatingCostRatioPct" :min="0" :step="0.01"
                           :precision="6" controls-position="right" style="width: 100%" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="dlg.remark" maxlength="200" show-word-limit
                    placeholder="例如：含网点与科技投入的月度经营费用预算" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="dlg.status" style="width: 100%">
            <el-option label="启用" value="ACTIVE" />
            <el-option label="停用" value="INACTIVE" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="!dlg.id">
          <el-button size="mini" icon="el-icon-document-copy" @click="onCopyPrev">带入上一月份的值</el-button>
        </el-form-item>
      </el-form>
      <div slot="footer">
        <el-button size="small" @click="dlg.show = false">取消</el-button>
        <el-button size="small" type="primary" :loading="dlg.submitting" @click="onSave">保存</el-button>
      </div>
    </el-dialog>
  </div>
</template>

<script>
/**
 * @file 运营成本补录页面
 * @desc 对应后端
 *       - com.prcp.business.params.operatingcost.OperatingCostController
 *
 *       端点:
 *         GET    /operating-cost          - 列表 + 汇总统计
 *         GET    /operating-cost/options  - 下拉选项 (方案 / 已录入月份)
 *         POST   /operating-cost          - 新增
 *         PUT    /operating-cost/{id}     - 更新
 *         DELETE /operating-cost/{id}     - 软删
 *
 * @desc 字段口径
 *       - operatingCost        运营成本值 (元/月), 页面按亿元展示
 *       - operatingCostRatio   运营成本比例 (小数存储, 0.05 = 5%)
 *       - periodMonth          月份 (存当月 1 号)
 *
 * @desc 对位 Python 版 PRCP pages/OperatingCostParam.tsx, 两版共用 prcp_db 同一张表
 *
 * @author zhanghh
 * @since 2026-12-16
 */
import request from '@/api/request'

const YI = 1e8
const WAN = 1e4

export default {
  name: 'OperatingCost',
  data() {
    return {
      // === 选项 ===
      schemes: [],
      availableMonths: [],

      // === 筛选 ===
      filterSchemeCode: '',
      filterStartMonth: '',
      filterEndMonth: '',
      keyword: '',

      // === 列表 ===
      records: [],
      summary: {},
      loading: false,
      tableHeight: 600,

      // === 新增/编辑 ===
      dlg: {
        show: false,
        submitting: false,
        id: null,
        schemeCode: 'GLOBAL',
        periodMonth: '',
        operatingCostWan: 0,
        operatingCostRatioPct: undefined,
        remark: '',
        status: 'ACTIVE'
      },

      rules: {
        periodMonth: [{ required: true, message: '请选择月份', trigger: 'change' }],
        schemeCode: [{ required: true, message: '请选择方案', trigger: 'change' }],
        operatingCostWan: [{ required: true, message: '请输入运营成本值', trigger: 'blur' }]
      }
    }
  },
  async mounted() {
    await this.loadOptions()
    await this.loadList()
    this.calcTableHeight()
    window.addEventListener('resize', this.calcTableHeight)
  },
  beforeDestroy() {
    window.removeEventListener('resize', this.calcTableHeight)
  },
  methods: {
    // ===== 格式化 =====
    /**
     * <p>元 → 亿元展示</p>
     *
     * @param {number} v - 元
     * @returns {string} 形如 "107.33 亿"
     */
    fmtYi(v) {
      if (v === null || v === undefined || v === '') return '-'
      return (Number(v) / YI).toLocaleString('zh-CN', {
        minimumFractionDigits: 2, maximumFractionDigits: 2
      }) + ' 亿'
    },
    /**
     * <p>小数比例 → 百分比</p>
     *
     * @param {number} v - 小数 (0.05 = 5%)
     * @returns {string} 形如 "2%"
     */
    fmtPct(v) {
      if (v === null || v === undefined || v === '') return '-'
      return (Number(v) * 100).toFixed(4).replace(/0+$/, '').replace(/\.$/, '') + '%'
    },
    /**
     * <p>时间戳格式化</p>
     *
     * @param {string} v - ISO 时间串
     * @returns {string} yyyy-MM-dd HH:mm
     */
    fmtTime(v) {
      if (!v) return '-'
      return String(v).replace('T', ' ').slice(0, 16)
    },
    /**
     * <p>计算表格高度</p>
     *
     * @returns {void}
     */
    calcTableHeight() {
      this.tableHeight = Math.max(320, window.innerHeight - 480)
    },

    // ===== 选项 =====
    /**
     * <p>加载下拉选项 (方案 + 已录入月份)</p>
     *
     * @returns {Promise<void>}
     */
    async loadOptions() {
      try {
        const r = (await request.get('/operating-cost/options')) || {}
        this.schemes = r.schemes || []
        this.availableMonths = r.months || []
      } catch (e) {
        this.$message.error('选项加载失败')
      }
    },

    // ===== 列表 =====
    /**
     * <p>加载列表 + 汇总统计</p>
     *
     * @returns {Promise<void>}
     */
    async loadList() {
      this.loading = true
      try {
        const params = {}
        if (this.filterSchemeCode) params.schemeCode = this.filterSchemeCode
        if (this.filterStartMonth) params.startMonth = this.filterStartMonth
        if (this.filterEndMonth) params.endMonth = this.filterEndMonth
        if (this.keyword && this.keyword.trim()) params.keyword = this.keyword.trim()
        const r = (await request.get('/operating-cost', { params })) || {}
        this.records = r.items || []
        this.summary = this.normalizeSummary(r.summary)
      } catch (e) {
        this.$message.error('列表加载失败')
      } finally {
        this.loading = false
      }
    },
    /**
     * <p>汇总字段归一化 (后端 camelCase 与前端取值对齐)</p>
     *
     * @param {Object} s - 后端 summary
     * @returns {Object} 归一化后的 summary
     */
    normalizeSummary(s) {
      const v = s || {}
      return {
        count: v.count || 0,
        totalOperatingCost: v.total_operating_cost !== undefined ? v.total_operating_cost
                                                              : (v.totalOperatingCost || 0),
        avgOperatingCost: v.avg_operating_cost !== undefined ? v.avg_operating_cost
                                                            : (v.avgOperatingCost || 0),
        avgRatio: v.avg_ratio !== undefined ? v.avg_ratio : v.avgRatio,
        monthCount: v.month_count !== undefined ? v.month_count : (v.monthCount || 0)
      }
    },
    /**
     * <p>重置筛选条件</p>
     *
     * @returns {void}
     */
    onReset() {
      this.filterSchemeCode = ''
      this.filterStartMonth = ''
      this.filterEndMonth = ''
      this.keyword = ''
      this.loadList()
    },

    // ===== 新增/编辑 =====
    /**
     * <p>打开新增弹窗</p>
     *
     * @returns {void}
     */
    onAdd() {
      this.dlg = {
        show: true, submitting: false, id: null,
        schemeCode: 'GLOBAL', periodMonth: '',
        operatingCostWan: 0, operatingCostRatioPct: undefined,
        remark: '', status: 'ACTIVE'
      }
      this.$nextTick(() => { if (this.$refs.form) this.$refs.form.clearValidate() })
    },
    /**
     * <p>打开编辑弹窗</p>
     *
     * @param {Object} row - 表格行
     * @returns {void}
     */
    onEdit(row) {
      this.dlg = {
        show: true, submitting: false, id: row.id,
        schemeCode: row.schemeCode,
        periodMonth: (row.periodMonth || '').slice(0, 7),
        operatingCostWan: Number(row.operatingCost || 0) / WAN,
        operatingCostRatioPct: row.operatingCostRatio != null ? Number(row.operatingCostRatio) * 100 : undefined,
        remark: row.remark || '',
        status: row.status || 'ACTIVE'
      }
      this.$nextTick(() => { if (this.$refs.form) this.$refs.form.clearValidate() })
    },
    /**
     * <p>带入上一月份的值</p>
     *
     * @returns {void}
     */
    onCopyPrev() {
      const ym = this.dlg.periodMonth
      if (!ym) {
        this.$message.warning('请先选择月份')
        return
      }
      const cand = this.records
        .filter(r => r.schemeCode === this.dlg.schemeCode && String(r.periodMonth).slice(0, 7) < ym)
        .sort((a, b) => (String(a.periodMonth) < String(b.periodMonth) ? 1 : -1))[0]
      if (!cand) {
        this.$message.warning('没有可复制的历史月份')
        return
      }
      this.dlg.operatingCostWan = Number(cand.operatingCost || 0) / WAN
      this.dlg.operatingCostRatioPct = cand.operatingCostRatio != null
        ? Number(cand.operatingCostRatio) * 100 : undefined
      this.dlg.remark = cand.remark || ''
      this.$message.success(`已带入 ${String(cand.periodMonth).slice(0, 7)} 的值`)
    },
    /**
     * <p>保存 (新增或更新)</p>
     *
     * @returns {Promise<void>}
     */
    async onSave() {
      try {
        await this.$refs.form.validate()
      } catch (e) {
        return
      }
      const d = this.dlg
      const payload = {
        schemeCode: d.schemeCode || 'GLOBAL',
        schemeId: (this.schemes.find(s => s.schemeCode === (d.schemeCode || 'GLOBAL')) || {}).id || null,
        periodMonth: d.periodMonth,
        operatingCost: Number(d.operatingCostWan || 0) * WAN,
        operatingCostRatio: d.operatingCostRatioPct == null ? null : Number(d.operatingCostRatioPct) / 100,
        remark: d.remark || null,
        status: d.status || 'ACTIVE'
      }
      d.submitting = true
      try {
        if (d.id) {
          await request.put(`/operating-cost/${d.id}`, payload)
          this.$message.success('已保存')
        } else {
          await request.post('/operating-cost', payload)
          this.$message.success('已新增')
        }
        d.show = false
        this.loadList()
      } catch (e) {
        const msg = (e && e.message) || '保存失败'
        this.$message.error(msg)
      } finally {
        d.submitting = false
      }
    },
    /**
     * <p>软删</p>
     *
     * @param {Object} row - 表格行
     * @returns {Promise<void>}
     */
    async onDelete(row) {
      try {
        await this.$confirm(`确认删除 ${String(row.periodMonth).slice(0, 7)} 的运营成本补录记录？`,
          '提示', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' })
      } catch (e) {
        return
      }
      try {
        await request.delete(`/operating-cost/${row.id}`)
        this.$message.success('已删除')
        this.loadList()
      } catch (e) {
        this.$message.error('删除失败')
      }
    },
    /**
     * <p>弹窗关闭后清理表单校验状态</p>
     *
     * @returns {void}
     */
    onDlgClosed() {
      if (this.$refs.form) this.$refs.form.clearValidate()
    }
  }
}
</script>

<style scoped>
/* 生效提示条：参数修改后需重新训练模型后生效 */
.effective-alert { margin-top: 12px; }

.page-wrap {
  padding: 12px;
}

.header-card {
  margin-bottom: 12px;
}

.page-title {
  font-size: 16px;
  font-weight: 600;
  color: #1d2129;
}

.page-title .sub {
  margin-left: 10px;
  font-size: 12px;
  font-weight: 400;
  color: #86909c;
}

.stat-row {
  margin-bottom: 12px;
}

.stat-card {
  margin-bottom: 0;
}

.stat-label {
  font-size: 12px;
  color: #86909c;
}

.stat-value {
  margin-top: 6px;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.2;
}

.filter-card {
  margin-bottom: 12px;
}

.info-alert {
  margin-bottom: 12px;
}

.alert-body {
  font-size: 12px;
  line-height: 1.9;
}

.alert-body code {
  padding: 1px 4px;
  border-radius: 3px;
  background: #f2f3f5;
  color: #0a5cad;
}
</style>
