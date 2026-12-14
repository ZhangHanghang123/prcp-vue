<template>
  <div class="esg-page">
    <el-tabs v-model="activeTab" type="border-card">
      <!-- Tab 1: 方案管理 -->
      <el-tab-pane label="📋 方案管理" name="schemes">
        <div v-loading="loading.schemes">
          <!-- 顶部按钮 -->
          <el-row :gutter="12" style="margin-bottom:12px">
            <el-col :span="16">
              <el-input v-model="schemeFilter.keyword" placeholder="搜索方案代码/名称" style="width:240px;margin-right:8px" clearable />
              <el-select v-model="schemeFilter.status" placeholder="状态" clearable style="width:120px;margin-right:8px">
                <el-option label="草稿" value="DRAFT" />
                <el-option label="就绪" value="READY" />
                <el-option label="归档" value="ARCHIVED" />
              </el-select>
              <el-button icon="el-icon-search" @click="loadSchemes">查询</el-button>
              <el-button icon="el-icon-refresh" @click="resetFilter">重置</el-button>
            </el-col>
            <el-col :span="8" style="text-align:right">
              <el-button type="primary" icon="el-icon-plus" @click="openSchemeDialog()">新建方案</el-button>
              <el-button icon="el-icon-magic-stick" @click="onQuickDemo">一键演示</el-button>
            </el-col>
          </el-row>

          <el-table :data="schemes" stripe size="small" border>
            <el-table-column prop="id" label="ID" width="60" />
            <el-table-column prop="schemeCode" label="方案代码" width="180" />
            <el-table-column prop="schemeName" label="方案名称" width="200" />
            <el-table-column prop="startDate" label="开始" width="100" />
            <el-table-column prop="endDate" label="结束" width="100" />
            <el-table-column prop="nFactors" label="因子数" width="70" />
            <el-table-column prop="nScenarios" label="情景数" width="80" />
            <el-table-column prop="nSteps" label="月步数" width="80" />
            <el-table-column label="操作" width="320" fixed="right">
              <template slot-scope="s">
                <el-button size="mini" type="text" icon="el-icon-view" @click="openSchemeDialog(s.row)">查看</el-button>
                <el-button size="mini" type="text" icon="el-icon-copy" @click="openCloneDialog(s.row)">克隆</el-button>
                <el-button size="mini" type="text" icon="el-icon-delete" style="color:#C9332B" @click="onDeleteScheme(s.row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-pagination class="pager" :page-size="schemesResp.pageSize" :total="schemesResp.total"
                          :current-page.sync="schemesResp.page" layout="total, prev, pager, next" @current-change="loadSchemes" />
        </div>
      </el-tab-pane>

      <!-- Tab 2: Svensson 曲线 -->
      <el-tab-pane label="📈 曲线维护" name="curves">
        <div v-loading="loading.curves">
          <el-row :gutter="12" style="margin-bottom:12px">
            <el-col :span="18">
              <el-tag size="medium" type="info" style="margin-right:8px">CNYBOND · 中债国债即期曲线</el-tag>
              <el-date-picker v-model="curveFilter.startDate" type="date" value-format="yyyy-MM-dd" placeholder="开始" style="width:140px;margin-right:6px" />
              <el-date-picker v-model="curveFilter.endDate" type="date" value-format="yyyy-MM-dd" placeholder="结束" style="width:140px;margin-right:8px" />
              <el-button icon="el-icon-search" @click="loadCurves">查询</el-button>
            </el-col>
          </el-row>

          <!-- 单日曲线还原 -->
          <el-card shadow="never" class="restore-card">
            <div slot="header">
              <span class="ana-title">原始曲线值</span>
              <span class="ana-note">中债国债即期曲线真实点值口径, 直接取数不做参数还原</span>
            </div>
            <el-form :model="restoreForm" label-width="80px" size="small" inline>
              <el-form-item label="数据源">
                <el-tag size="medium" type="info">CNYBOND · 中债国债即期曲线</el-tag>
              </el-form-item>
              <el-form-item label="曲线日">
                <el-date-picker v-model="restoreForm.curveDate" type="date" value-format="yyyy-MM-dd"
                                style="width:150px" @change="onRestoreDateChange" />
              </el-form-item>
              <el-form-item label="期限(月)">
                <el-input v-model="restoreForm.tenorsStr" placeholder="1,3,6,12,24,60,120,360" style="width:230px" />
              </el-form-item>
              <el-form-item>
                <el-button type="primary" icon="el-icon-search" :loading="restoreLoading" @click="loadRestore">查询</el-button>
              </el-form-item>
            </el-form>

            <el-row :gutter="10" class="restore-stats">
              <el-col :span="6"><div class="stat-label">短端利率 (1M)</div><div class="stat-value">{{ restoreStat.short }}</div></el-col>
              <el-col :span="6"><div class="stat-label">长端利率 ({{ restoreStat.longLabel }})</div><div class="stat-value">{{ restoreStat.long }}</div></el-col>
              <el-col :span="6"><div class="stat-label">期限溢价 (长端−短端)</div><div class="stat-value">{{ restoreStat.slope }}</div></el-col>
              <el-col :span="6"><div class="stat-label">期限点数</div><div class="stat-value">{{ restoreStat.pointCount }}</div></el-col>
            </el-row>

            <el-row :gutter="12">
              <el-col :span="14">
                <div ref="curveChart" class="curve-chart"></div>
              </el-col>
              <el-col :span="10">
                <div class="param-title">口径说明</div>
                <div class="param-desc">
                  中债国债即期收益率曲线为<b>真实点值口径</b> (每个期限一个实测即期收益率),
                  不做模型参数还原、不外推 —— 下方「各期限即期利率」即为其真实收益率。<br><br>
                  本页只维护原始曲线值: 数据由中债导入, 不提供参数录入与批量导入。
                </div>
              </el-col>
            </el-row>

            <div class="param-title">各期限即期利率</div>
            <el-table :data="restorePointRows" size="mini" border max-height="260">
              <el-table-column label="期限(月)" width="110" prop="tenorMonths" />
              <el-table-column label="即期收益率" width="130">
                <template slot-scope="s">{{ s.row.spotPercent != null ? Number(s.row.spotPercent).toFixed(4) + '%' : '-' }}</template>
              </el-table-column>
              <el-table-column label="口径" prop="curveType">
                <template slot-scope="s">
                  <el-tag size="mini" effect="plain">{{ s.row.curveType === 'SPOT' ? '点值' : '参数还原' }}</el-tag>
                </template>
              </el-table-column>
            </el-table>
          </el-card>

          <div class="ana-note" style="margin: 2px 0 6px">原始曲线值清单 (曲线日 × 期限 × 即期收益率)</div>
          <el-table :data="curves" stripe size="small" border>
            <el-table-column prop="id" label="ID" width="60" />
            <el-table-column prop="curveDate" label="曲线日" width="120" />
            <el-table-column prop="source" label="数据源" width="110" />
            <el-table-column label="期限(月)" width="100">
              <template slot-scope="s">{{ s.row.tenorMonths != null ? s.row.tenorMonths : '-' }}</template>
            </el-table-column>
            <el-table-column label="即期利率" width="110">
              <template slot-scope="s">
                <span v-if="s.row.spotPercent != null">{{ Number(s.row.spotPercent).toFixed(4) }}%</span>
                <span v-else>-</span>
              </template>
            </el-table-column>
            <el-table-column prop="description" label="描述" />
          </el-table>
        </div>
      </el-tab-pane>

      <!-- Tab 3: 运行历史 -->
      <el-tab-pane label="🔄 运行历史" name="runs">
        <div v-loading="loading.runs">
          <el-row :gutter="12" style="margin-bottom:12px">
            <el-col :span="20">
              <el-select v-model="runFilter.schemeId" placeholder="按方案筛选" clearable style="width:200px;margin-right:8px" filterable>
                <el-option v-for="s in schemes" :key="s.id" :label="`${s.schemeCode} - ${s.schemeName}`" :value="s.id" />
              </el-select>
              <el-select v-model="runFilter.runType" placeholder="类型" clearable style="width:140px;margin-right:8px">
                <el-option label="PCA 拟合" value="PCA_FIT" />
                <el-option label="HJM 生成" value="HJM_GENERATE" />
                <el-option label="情景集生成" value="SCENARIO_GENERATE" />
              </el-select>
              <el-button icon="el-icon-search" @click="loadAllRuns">查询</el-button>
            </el-col>
          </el-row>

          <el-table :data="allRuns" stripe size="small" border>
            <el-table-column prop="id" label="ID" width="60" />
            <el-table-column prop="schemeCode" label="方案" width="180" />
            <el-table-column label="类型" width="120">
              <template slot-scope="s">
                <el-tag size="mini" :type="runTypeColor(s.row.runType)">{{ runTypeLabel(s.row.runType) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="80">
              <template slot-scope="s">
                <el-tag size="mini" :type="s.row.status==='SUCCESS'?'success':'danger'">{{ s.row.status }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="durationMs" label="耗时(ms)" width="100" />
            <el-table-column prop="createdAt" label="创建时间" width="180" />
            <el-table-column label="摘要" min-width="200">
              <template slot-scope="s">
                <el-button size="mini" type="text" @click="openRunDialog(s.row)">查看详情</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-tab-pane>

      <!-- Tab 4: 情景集 -->
      <el-tab-pane label="🎬 情景生成" name="generate">
        <div v-loading="loading.packages">
          <!-- 生成参数表单 -->
          <el-card shadow="never" class="gen-card">
            <div slot="header">
              <span class="gen-title">生成情景包</span>
              <span class="gen-note">桥接 citideepalm HJM 引擎 · 研究用途, 非生产口径</span>
            </div>
            <el-form :model="genForm" label-width="110px" size="small" inline>
              <el-form-item label="数据源">
                <el-tag size="medium" type="info">CNYBOND · 中债国债即期曲线</el-tag>
              </el-form-item>
              <el-form-item label="起始日期">
                <el-date-picker v-model="genForm.start_date" type="date" value-format="yyyy-MM-dd" style="width:150px" />
              </el-form-item>
              <el-form-item label="结束日期">
                <el-date-picker v-model="genForm.end_date" type="date" value-format="yyyy-MM-dd" style="width:150px" />
              </el-form-item>
              <el-form-item label="情景数">
                <el-input-number v-model="genForm.n_scenarios" :min="10" :max="2000" :step="10" style="width:120px" />
              </el-form-item>
              <el-form-item label="随机种子">
                <el-input-number v-model="genForm.seed" :min="1" :max="999999" style="width:130px" />
              </el-form-item>
              <el-form-item label="关联方案">
                <el-select v-model="genForm.scheme_id" placeholder="可选" clearable filterable style="width:200px">
                  <el-option v-for="s in schemes" :key="s.id" :label="s.schemeCode" :value="s.id" />
                </el-select>
              </el-form-item>
              <el-form-item>
                <el-button type="primary" icon="el-icon-video-play" :loading="generating" @click="onGenerate">生成情景包</el-button>
                <el-button icon="el-icon-refresh" @click="loadPackages">刷新</el-button>
              </el-form-item>
            </el-form>
          </el-card>

          <!-- 情景包清单 -->
          <el-table :data="packages" stripe size="small" border class="pkg-table">
            <el-table-column prop="id" label="ID" width="60" />
            <el-table-column prop="packageCode" label="包编码" width="150" />
            <el-table-column prop="nScenarios" label="情景数" width="80" />
            <el-table-column label="情景×月×期限" width="130">
              <template slot-scope="s">
                <span v-if="s.row.pathsShapeJson">{{ JSON.parse(s.row.pathsShapeJson || '[]').join(' × ') }}</span>
                <span v-else>-</span>
              </template>
            </el-table-column>
            <el-table-column prop="nFactors" label="因子数" width="70" />
            <el-table-column prop="seed" label="种子" width="70" />
            <el-table-column label="1M 均值" width="100">
              <template slot-scope="s">{{ fmtPct(s.row.y1mMean) }}</template>
            </el-table-column>
            <el-table-column label="30Y 均值" width="100">
              <template slot-scope="s">{{ fmtPct(s.row.y30yMean) }}</template>
            </el-table-column>
            <el-table-column label="文件大小" width="100">
              <template slot-scope="s">{{ fmtBytes(s.row.fileBytes) }}</template>
            </el-table-column>
            <el-table-column label="耗时" width="90">
              <template slot-scope="s">{{ s.row.durationMs != null ? (s.row.durationMs / 1000).toFixed(1) + 's' : '-' }}</template>
            </el-table-column>
            <el-table-column prop="status" label="状态" width="80">
              <template slot-scope="s"><el-tag size="mini" :type="s.row.status === 'SUCCESS' ? 'success' : 'info'">{{ s.row.status }}</el-tag></template>
            </el-table-column>
            <el-table-column prop="createdAt" label="生成时间" width="170" />
            <el-table-column label="操作" width="140" fixed="right">
              <template slot-scope="s">
                <el-button size="mini" type="text" icon="el-icon-data-analysis" @click="onAnalyze(s.row)">结果分析</el-button>
                <el-dropdown size="mini" trigger="click" @command="c => onPkgDownload(c, s.row)">
                  <el-button size="mini" type="text" icon="el-icon-download">
                    情景下载<i class="el-icon-arrow-down el-icon--right"></i>
                  </el-button>
                  <el-dropdown-menu slot="dropdown">
                    <el-dropdown-item command="csv" icon="el-icon-document">
                      导出 CSV 明细
                    </el-dropdown-item>
                    <el-dropdown-item command="npz" icon="el-icon-folder-opened">
                      导出 NPZ 数值包
                    </el-dropdown-item>
                    <el-dropdown-item command="csv1" divided icon="el-icon-s-operation">
                      仅第 1 个情景 (CSV)
                    </el-dropdown-item>
                  </el-dropdown-menu>
                </el-dropdown>
                <el-button size="mini" type="text" icon="el-icon-view" @click="onPkgDetail(s.row)">详情</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-tab-pane>

      <!-- Tab 5: 缓存诊断 -->
      <el-tab-pane label="📊 结果分析" name="analysis">
        <div v-loading="loading.analysis">
          <el-alert type="warning" :closable="false" show-icon
                    title="研究用途, 非生产口径"
                    description="情景包由 citideepalm HJM 引擎生成, 报价口径与用途声明见包详情 metadata; production_approved=false / real_bank_accepted=false。" />

          <el-row :gutter="12" class="ana-toolbar">
            <el-col :span="10">
              <el-select v-model="analysisPkgId" placeholder="选择情景包" filterable style="width:100%" @change="onPkgChange">
                <el-option v-for="p in packages" :key="p.id"
                           :label="`${p.packageCode} · ${p.nScenarios}情景 · seed ${p.seed}`" :value="p.id" />
              </el-select>
            </el-col>
            <el-col :span="14">
              <el-select v-model="anaCurveLimit" size="mini" style="width:110px">
                <el-option label="5 条曲线" :value="5" />
                <el-option label="10 条曲线" :value="10" />
                <el-option label="20 条曲线" :value="20" />
                <el-option label="50 条曲线" :value="50" />
              </el-select>
              <span class="ana-label">月份</span>
              <el-slider v-model="anaMonth" :min="0" :max="Math.max(0, (anaData.n_months || 1) - 1)" :show-tooltip="false" style="width:200px;display:inline-block;vertical-align:middle" />
              <span class="ana-val">M{{ anaMonth }}</span>
              <span class="ana-label">情景</span>
              <el-input-number v-model="anaScenario" :min="0" :max="Math.max(0, (anaData.n_scenarios || 1) - 1)" size="mini" style="width:100px" />
              <el-button size="mini" type="primary" icon="el-icon-refresh" style="margin-left:8px" @click="loadAnalysis">刷新</el-button>
            </el-col>
          </el-row>

          <!-- ① PCA 因子 -->
          <el-card shadow="never" class="ana-card">
            <div slot="header"><span class="ana-title">① PCA 因子分解</span>
              <span class="ana-note" v-if="pcaFactors.length">{{ pcaFactors.length }} 个主成分 · 载荷 × {{ (pcaFactors[0] && pcaFactors[0].loadings || []).length }} 期限</span>
            </div>
            <div class="ana-help">
                          <div class="ana-help-head" @click="toggleHelp('pca')">
                            <i class="el-icon-question"></i>
                            <span class="ana-help-sum">{{ helpText.pca.summary }}</span>
                            <i class="el-icon-arrow-right ana-help-arrow" :class="{ 'is-open': helpOpen.pca }"></i>
                          </div>
                          <div class="ana-help-body" v-show="helpOpen.pca">
                            <div class="ana-help-row"><span class="ana-help-k">这是什么</span><span class="ana-help-v">{{ helpText.pca.what }}</span></div>
                            <div class="ana-help-row"><span class="ana-help-k">怎么看</span><span class="ana-help-v">{{ helpText.pca.how }}</span></div>
                            <div class="ana-help-row"><span class="ana-help-k">怎么用</span><span class="ana-help-v">{{ helpText.pca.use }}</span></div>
                            <div class="ana-help-row ana-help-warn"><span class="ana-help-k">注意</span><span class="ana-help-v">{{ helpText.pca.warn }}</span></div>
                          </div>
                        </div>
            <el-row :gutter="12">
              <el-col :span="10">
                <div ref="pcaChart" class="ana-chart" style="height:280px"></div>
              </el-col>
              <el-col :span="14">
                <el-table :data="pcaFactors" size="mini" border>
                  <el-table-column label="因子" width="70">
                    <template slot-scope="s"><el-tag size="mini" effect="plain">{{ s.row.label }}</el-tag></template>
                  </el-table-column>
                  <el-table-column label="解释方差" width="110">
                    <template slot-scope="s">{{ s.row.ratio != null ? (s.row.ratio * 100).toFixed(2) + '%' : '-' }}</template>
                  </el-table-column>
                  <el-table-column label="含义">
                    <template slot-scope="s">{{ factorDesc(s.row.label) }}</template>
                  </el-table-column>
                </el-table>
              </el-col>
            </el-row>
          </el-card>

          <!-- ② 曲线族 -->
          <el-card shadow="never" class="ana-card">
            <div slot="header"><span class="ana-title">② 情景曲线族</span>
              <span class="ana-note">横轴期限(月) · 纵轴收益率 · 固定月份 M{{ anaMonth }}</span>
            </div>
            <div class="ana-help">
                          <div class="ana-help-head" @click="toggleHelp('curve')">
                            <i class="el-icon-question"></i>
                            <span class="ana-help-sum">{{ helpText.curve.summary }}</span>
                            <i class="el-icon-arrow-right ana-help-arrow" :class="{ 'is-open': helpOpen.curve }"></i>
                          </div>
                          <div class="ana-help-body" v-show="helpOpen.curve">
                            <div class="ana-help-row"><span class="ana-help-k">这是什么</span><span class="ana-help-v">{{ helpText.curve.what }}</span></div>
                            <div class="ana-help-row"><span class="ana-help-k">怎么看</span><span class="ana-help-v">{{ helpText.curve.how }}</span></div>
                            <div class="ana-help-row"><span class="ana-help-k">怎么用</span><span class="ana-help-v">{{ helpText.curve.use }}</span></div>
                            <div class="ana-help-row ana-help-warn"><span class="ana-help-k">注意</span><span class="ana-help-v">{{ helpText.curve.warn }}</span></div>
                          </div>
                        </div>
            <div ref="curveFamilyChart" class="ana-chart" style="height:300px"></div>
          </el-card>

          <!-- ③ 分位数带 -->
          <el-card shadow="never" class="ana-card">
            <div slot="header"><span class="ana-title">③ 分位数带</span>
              <span class="ana-note">横轴月份 · 纵轴收益率 · 每条 P50 中位数线周围的同色阴影 = 该期限的 P10–P90 区间</span>
            </div>
            <div class="ana-help">
                          <div class="ana-help-head" @click="toggleHelp('band')">
                            <i class="el-icon-question"></i>
                            <span class="ana-help-sum">{{ helpText.band.summary }}</span>
                            <i class="el-icon-arrow-right ana-help-arrow" :class="{ 'is-open': helpOpen.band }"></i>
                          </div>
                          <div class="ana-help-body" v-show="helpOpen.band">
                            <div class="ana-help-row"><span class="ana-help-k">这是什么</span><span class="ana-help-v">{{ helpText.band.what }}</span></div>
                            <div class="ana-help-row"><span class="ana-help-k">怎么看</span><span class="ana-help-v">{{ helpText.band.how }}</span></div>
                            <div class="ana-help-row"><span class="ana-help-k">怎么用</span><span class="ana-help-v">{{ helpText.band.use }}</span></div>
                            <div class="ana-help-row ana-help-warn"><span class="ana-help-k">注意</span><span class="ana-help-v">{{ helpText.band.warn }}</span></div>
                          </div>
                        </div>
            <div ref="quantileChart" class="ana-chart" style="height:300px"></div>
          </el-card>

          <!-- ④ 期限结构 + 因子序列 -->
          <el-row :gutter="12">
            <el-col :span="14">
              <el-card shadow="never" class="ana-card">
                <div slot="header"><span class="ana-title">④ 期限结构</span>
                  <span class="ana-note">情景 #{{ anaScenario }} 在代表月份的整条曲线</span>
                </div>
                <div class="ana-help">
                              <div class="ana-help-head" @click="toggleHelp('term')">
                                <i class="el-icon-question"></i>
                                <span class="ana-help-sum">{{ helpText.term.summary }}</span>
                                <i class="el-icon-arrow-right ana-help-arrow" :class="{ 'is-open': helpOpen.term }"></i>
                              </div>
                              <div class="ana-help-body" v-show="helpOpen.term">
                                <div class="ana-help-row"><span class="ana-help-k">这是什么</span><span class="ana-help-v">{{ helpText.term.what }}</span></div>
                                <div class="ana-help-row"><span class="ana-help-k">怎么看</span><span class="ana-help-v">{{ helpText.term.how }}</span></div>
                                <div class="ana-help-row"><span class="ana-help-k">怎么用</span><span class="ana-help-v">{{ helpText.term.use }}</span></div>
                                <div class="ana-help-row ana-help-warn"><span class="ana-help-k">注意</span><span class="ana-help-v">{{ helpText.term.warn }}</span></div>
                              </div>
                            </div>
                <div ref="termStructureChart" class="ana-chart" style="height:280px"></div>
              </el-card>
            </el-col>
            <el-col :span="10">
              <el-card shadow="never" class="ana-card">
                <div slot="header"><span class="ana-title">⑤ 因子序列</span>
                  <span class="ana-note">情景 #{{ anaScenario }} 的 3 因子时间序列</span>
                </div>
                <div class="ana-help">
                              <div class="ana-help-head" @click="toggleHelp('factor')">
                                <i class="el-icon-question"></i>
                                <span class="ana-help-sum">{{ helpText.factor.summary }}</span>
                                <i class="el-icon-arrow-right ana-help-arrow" :class="{ 'is-open': helpOpen.factor }"></i>
                              </div>
                              <div class="ana-help-body" v-show="helpOpen.factor">
                                <div class="ana-help-row"><span class="ana-help-k">这是什么</span><span class="ana-help-v">{{ helpText.factor.what }}</span></div>
                                <div class="ana-help-row"><span class="ana-help-k">怎么看</span><span class="ana-help-v">{{ helpText.factor.how }}</span></div>
                                <div class="ana-help-row"><span class="ana-help-k">怎么用</span><span class="ana-help-v">{{ helpText.factor.use }}</span></div>
                                <div class="ana-help-row ana-help-warn"><span class="ana-help-k">注意</span><span class="ana-help-v">{{ helpText.factor.warn }}</span></div>
                              </div>
                            </div>
                <div ref="factorChart" class="ana-chart" style="height:280px"></div>
              </el-card>
            </el-col>
          </el-row>
        </div>
      </el-tab-pane>
    </el-tabs>

    <!-- 方案 编辑/查看 弹窗 -->
    <el-dialog :title="schemeDialog.id ? (schemeDialog.viewOnly ? '查看方案' : '编辑方案') : '新建方案'" :visible.sync="schemeDialog.visible" width="720px">
      <el-form :model="schemeDialog.form" label-width="120px" size="small">
        <el-row :gutter="12">
          <el-col :span="12"><el-form-item label="方案代码"><el-input v-model="schemeDialog.form.schemeCode" :disabled="schemeDialog.id" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="方案名称"><el-input v-model="schemeDialog.form.schemeName" /></el-form-item></el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :span="8"><el-form-item label="因子数">
            <el-input-number v-model="schemeDialog.form.nFactors" :min="1" :max="6" />
          </el-form-item></el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :span="8"><el-form-item label="开始日期"><el-date-picker v-model="schemeDialog.form.startDate" type="date" value-format="yyyy-MM-dd" style="width:100%" /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="结束日期"><el-date-picker v-model="schemeDialog.form.endDate" type="date" value-format="yyyy-MM-dd" style="width:100%" /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="随机种子"><el-input-number v-model="schemeDialog.form.seed" :min="0" /></el-form-item></el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :span="12"><el-form-item label="情景数"><el-input-number v-model="schemeDialog.form.nScenarios" :min="10" :max="10000" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="月步数"><el-input-number v-model="schemeDialog.form.nSteps" :min="12" :max="360" /></el-form-item></el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :span="24"><el-form-item label="期限数组(月)"><el-input v-model="schemeDialog.form.maturitiesMonthsStr" placeholder="逗号分隔，如 1,3,6,12,24,60,120,240" /></el-form-item></el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :span="24"><el-form-item label="初始利率(%)"><el-input v-model="schemeDialog.form.initialYieldsPctStr" placeholder="逗号分隔，与期限数组等长（可选）" /></el-form-item></el-col>
        </el-row>
        <el-form-item label="描述"><el-input v-model="schemeDialog.form.description" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <span slot="footer">
        <el-button @click="schemeDialog.visible=false">取消</el-button>
        <el-button v-if="!schemeDialog.viewOnly" type="primary" @click="submitScheme">保存</el-button>
      </span>
    </el-dialog>

    <!-- 克隆弹窗 -->
    <el-dialog title="克隆方案" :visible.sync="cloneDialog.visible" width="480px">
      <el-form label-width="100px" size="small">
        <el-form-item label="新方案代码"><el-input v-model="cloneDialog.newCode" /></el-form-item>
        <el-form-item label="新方案名称"><el-input v-model="cloneDialog.newName" placeholder="留空则自动加 '副本' 后缀" /></el-form-item>
      </el-form>
      <span slot="footer">
        <el-button @click="cloneDialog.visible=false">取消</el-button>
        <el-button type="primary" @click="submitClone">克隆</el-button>
      </span>
    </el-dialog>

    

    <!-- 批量导入弹窗 -->
        <!-- 利率还原弹窗 -->
        <!-- Run 详情弹窗 -->
    <el-dialog title="Run 详情" :visible.sync="runDialog.visible" width="640px">
      <el-descriptions :column="2" border size="small" v-if="runDialog.data.id">
        <el-descriptions-item label="ID">{{ runDialog.data.id }}</el-descriptions-item>
        <el-descriptions-item label="方案">{{ runDialog.data.schemeCode }}</el-descriptions-item>
        <el-descriptions-item label="类型">{{ runDialog.data.runType }}</el-descriptions-item>
        <el-descriptions-item label="状态">{{ runDialog.data.status }}</el-descriptions-item>
        <el-descriptions-item label="耗时(ms)">{{ runDialog.data.durationMs }}</el-descriptions-item>
        <el-descriptions-item label="创建时间">{{ runDialog.data.createdAt }}</el-descriptions-item>
      </el-descriptions>
      <el-tabs v-if="runDialog.data.id">
        <el-tab-pane label="Params"><pre>{{ JSON.stringify(runDialog.data.params, null, 2) }}</pre></el-tab-pane>
        <el-tab-pane label="Output"><pre style="max-height:400px;overflow:auto">{{ JSON.stringify(runDialog.data.output, null, 2) }}</pre></el-tab-pane>
      </el-tabs>
      <span slot="footer">
        <el-button @click="runDialog.visible=false">关闭</el-button>
      </span>
    </el-dialog>

    <!-- Scenario Stats 弹窗 -->
    </el-dialog>

  </div>
</template>

<script>
import * as api from '@/api/esg'

/**
 * @file ESG 场景工厂 (情景生成 + 结果分析)
 * @desc 基于 Svensson 曲线的 HJM 模型 + PCA 拟合, 生成多套利率情景。
 *       包含 5 个 Tab:
 *         1) 方案管理 - Svensson 拟合方案 + PCA 因子数 + 情景数 + 月步数 + 期限数组
 *         2) Svensson 曲线 - 每日 θ₀/θ₁/θ₂/θ₃/λ₁/λ₂ 参数 (支持批量导入 + 单日利率还原)
 *         3) 运行历史 - PCA 拟合 / HJM 生成 / 情景集生成 三类历史
 *         4) 情景集 - 情景集列表 (nScenarios × nSteps × nMaturities) + 统计 + 下载
 *         5) 缓存诊断 - 内存缓存状态 JSON 展示
 *       一键演示 = 走「🎬 情景生成」桥接 citideepalm HJM 引擎, 生成情景包并跳转到「📊 结果分析」。
 *       ⚠️ 旧的「执行」下拉 (fit-pca / generate-hjm / generate / run-all) 是 Java 版自研 HJM 链路,
 *          已被 ESG 场景工厂取代, 仅保留历史兼容, 新功能请走「🎬 情景生成」。
 *
 * @author zhanghh
 * @since 2026-10-09
 *
 * 关联 API:
 *   GET    /esg/scheme?keyword=&status=&page=&pageSize=      - 方案分页
 *   POST   /esg/scheme                                         - 新建方案
 *   PUT    /esg/scheme/{id}                                    - 更新方案
 *   DELETE /esg/scheme/{id}                                    - 删除方案
 *   POST   /esg/scheme/{id}/clone                              - 克隆方案
 *   POST   /esg/scheme/{id}/fit-pca    | run-all | generate-hjm | generate-scenarios - 执行
 *   POST   /esg-bridge/generate                                 - 情景生成 (新版, 桥接 citideepalm)
 *   GET    /esg/curve?source=&startDate=&endDate=              - 曲线列表
 *   GET    /esg/curve/sources                                  - 曲线数据源汇总
 *   POST   /esg/curve                                          - 新增/更新单条 (upsert)
 *   POST   /esg/curve/bulk                                     - 批量导入
 *   POST   /esg/svensson-rates                                 - 单日利率还原
 *   GET    /esg/run?schemeId=&runType=&page=&pageSize=         - 运行历史
 *   GET    /esg/run/{id}                                       - 运行详情
 *   GET    /esg/scenario?schemeId=&page=&pageSize=             - 情景集
 *   GET    /esg/scenario/stats/{scenarioCode}                  - 情景统计
 *   GET    /esg/scenario/download/{scenarioCode}               - 下载
 *   GET    /esg/cache                                          - 缓存信息
 *
 * 关联组件: 无
 * 关联路由: /esg (group: 利率情景生成器)
 */
export default {
  data() {
    return {
      activeTab: 'schemes',
      loading: { schemes: false, curves: false, runs: false, packages: false, analysis: false },
      // ===== 方案 =====
      schemeFilter: { keyword: '', status: '' },
      schemes: [],
      schemesResp: { page: 1, pageSize: 10, total: 0 },
      schemeDialog: {
        visible: false, id: null, viewOnly: false,
        form: this._emptySchemeForm()
      },
      cloneDialog: { visible: false, srcId: null, newCode: '', newName: '' },
      // ===== 曲线 =====
      curveFilter: { source: 'CNYBOND', startDate: '', endDate: '' },
      curves: [],
      curveSourcesItems: [],
      // ===== 单日曲线还原 =====
      restoreForm: { source: 'CNYBOND', curveDate: '', tenorsStr: '1,3,6,12,24,60,120,360' },
      restoreLoading: false,
      restoreStat: { short: '-', long: '-', longLabel: '30Y', slope: '-', pointCount: 0, curveType: 'SPOT' },
      restorePointRows: [],
      // ===== 结果分析 · 业务说明 =====
      helpOpen: { pca: false, curve: false, band: false, term: false, factor: false },
      helpText: {
        pca: {
          summary: '把历史收益率曲线拆成 3 个可解释的形状因子 —— 情景模拟本质上就是在这 3 个维度上做随机游走',
          what: '对标定区间内中债收益率曲线的历史波动做主成分分解, 得到 3 个互相正交的形状因子: 利率水平 (整条曲线上下平移)、期限斜率 (短端与长端的相对倾斜)、曲度 (曲线中段的弯曲)。图中每条实线是某个因子在 180 个期限上的载荷 —— 载荷绝对值越大的期限, 该因子变化时该期限的利率变动越多; 紫色虚线是平均收益率曲线 (中心路径), 即各期限的历史中枢。',
          how: '① 看某条载荷曲线在哪段期限上隆起 —— 隆起的期限段就是该因子最敏感的地方; ② 看载荷符号 —— 正值表示该因子上升时该期限利率同向上行, 负值则相反; ③ 载荷绝对值最大的期限 = 该因子冲击的主要传导渠道; ④ 右侧表格的「解释方差」说明该因子能解释多少历史波动 —— 利率水平通常在 90% 以上, 意味着利率风险主要是水平风险, 期限结构风险占比较小。',
          use: '① 风险归因 —— 判断利率风险主要来自水平移动还是期限结构扭曲, 决定对冲工具选择 (利率期货 vs 久期/曲线工具); ② 情景解读 —— 解释某条情景曲线为什么长成那个形状; ③ 传导分析 —— 评估冲击对不同期限资产负债定价的影响差异。',
          warn: '因子基于历史标定区间拟合, 样本外极端市场 (如流动性危机) 下可能失真; 且因子间正交仅限样本内, 不代表结构性独立。'
        },
        curve: {
          summary: '同一月份下所有情景各自的完整收益率曲线 —— 直观对比曲线形态的分散程度',
          what: '固定在时间轴上的某一个月份 (顶部滑块可调), 把该月所有情景的整条曲线画在一起。每条线是一个独立情景, 横轴是期限 (1M~360M), 纵轴是该期限的收益率。',
          how: '① 看分散度 —— 曲线之间纵向拉得越开, 说明该月份的不确定性越高; ② 看形态 —— 若所有曲线同向上方倾斜, 属「平行上移」(整体重定价); 若有的陡有的平, 属「扭曲」(期限结构变化); ③ 看倒挂 —— 出现短端高于长端的曲线代表衰退或紧缩预期情景; ④ 哪段期限的曲线最分散, 风险就集中在那段。',
          use: '① 估值对冲 —— 按情景族为不同期限的资产负债做配比; ② 压力测试 —— 取最极端的曲线作为压力情景输入; ③ 融资成本区间 —— 估算未来各期限资金成本的分布区间, 供预算参考。',
          warn: '曲线条数可调 (5/10/20/50), 数量越多曲线越密; 各情景同概率, 不代表发生概率, 不能直接当作概率加权结果使用。'
        },
        band: {
          summary: '每个期限在 37 个月里的 P10–P90 区间 —— 衡量利率不确定性随时间的演化',
          what: '换一个视角: 不看「某个月有哪些情景」, 而看「每个期限的利率在时间上如何分布」。每个关注期限 (1/3/6/12/24/60/120/240/360 月) 一条带子, 横轴是 37 个月, 纵轴是收益率; 阴影带为 P10–P90 区间, 中间深色线是 P50 中位数。',
          how: '① 看带宽 —— 带子越宽说明该时点该期限的利率越不确定, 是风险的量化表达; ② 看中心线走势 —— 中位数持续向上或向下走, 是该期限的系统性方向 (不是噪声); ③ 看带宽随时间的变化 —— 先扩后收说明冲击后逐步回归历史中枢, 持续扩张说明不确定性在累积。',
          use: '① 流动性与融资规划 —— 找出融资成本最不确定的时点, 提前锁价或预留额度; ② 压力边界 —— P10 下沿可作为压力测试的利率输入 (比单取均值更保守); ③ 风险预算 —— 按带宽大小分配限额, 宽的期限给更多额度。',
          warn: '分位数来自有限的情景样本 (常见 50 条), P10/P90 属经验分位, 样本量小时分位估计本身有误差; 远期月份的不确定性必然大于近期, 属正常现象而非模型缺陷。'
        },
        term: {
          summary: '单个情景在 5 个代表月份的曲线演化 —— 判断是「整体重定价」还是「期限结构扭曲」',
          what: '固定某一个情景 (顶部「情景」输入框可切换), 把它在第 0 / 6 / 12 / 24 / 36 月的整条曲线叠在一起, 看这条路径上曲线形态如何演变。',
          how: '① 平行移动 —— 曲线整体上下平移而形状不变, 属纯水平冲击 (利率整体重定价), 久期缺口的影响最直接; ② 枢轴点移动 —— 短端与长端反向变动、曲线绕某点旋转, 属期限结构扭曲; ③ 陡峭化 / 平坦化 —— 曲线变陡或变平, 反映期限溢价的变化 (长端相对短端更贵或更便宜)。',
          use: '① 资产负债管理 —— 判断重定价型情景对净久期缺口的冲击幅度, 据此调整久期敞口; ② 情景分类 —— 把全部情景归类为「平移型 / 扭曲型」, 便于分组合并与压力测试排序; ③ 汇报沟通 —— 用一个情景的曲线演化向管理层讲清楚利率情景的具体故事。',
          warn: '仅展示指定的那一个情景; 换情景编号即可对比不同情景的演化路径, 建议结合图②看全族分布。'
        },
        factor: {
          summary: '情景生成过程中 3 个因子的时间路径 —— 揭示这个情景由哪个因子主导',
          what: '情景包不是直接「随机抽一条曲线」, 而是让 3 个因子 (利率水平 / 期限斜率 / 曲度) 各自做随机游走, 再合成为完整曲线。这张图画的就是这 3 条随机游走轨迹, 横轴是 37 个月, 纵轴是因子值 (0 = 历史中枢)。',
          how: '① 看主导因子 —— 哪条线振幅最大, 哪个因子主导这个情景; ② 看偏离幅度 —— 因子值离 0 越远说明越极端, 越接近 0 越接近历史常态; ③ 看时序 —— 是全程单向偏离 (持续性冲击) 还是中途拐头 (冲击后回落), 前者对资产负债久期的持续影响更久。',
          use: '① 情景解读 —— 一句话说清「这个情景是利率上行的 / 陡峭化的 / 衰退倒挂的」, 便于汇报与决策讨论; ② 合理性校验 —— 因子轨迹若超出历史经验范围, 需警惕该情景的极端程度; ③ 风险贡献分解 —— 把一个形态复杂的完整情景拆成 3 个可解释维度。',
          warn: '因子值是标准化后的偏离量, 无量纲, 只反映方向与相对幅度, 不能直接换算成基点; 路径由随机种子决定, 同一 seed 可复现。'
        }
      },
      // ===== 结果分析 · 业务说明 =====
      helpOpen: { pca: false, curve: false, band: false, term: false, factor: false },
      helpText: {
        pca: {
          summary: '把历史收益率曲线拆成 3 个可解释的形状因子 —— 情景模拟本质上就是在这 3 个维度上做随机游走',
          what: '对标定区间内中债收益率曲线的历史波动做主成分分解, 得到 3 个互相正交的形状因子: 利率水平 (整条曲线上下平移)、期限斜率 (短端与长端的相对倾斜)、曲度 (曲线中段的弯曲)。图中每条实线是某个因子在 180 个期限上的载荷 —— 载荷绝对值越大的期限, 该因子变化时该期限的利率变动越多; 紫色虚线是平均收益率曲线 (中心路径), 即各期限的历史中枢。',
          how: '① 看某条载荷曲线在哪段期限上隆起 —— 隆起的期限段就是该因子最敏感的地方; ② 看载荷符号 —— 正值表示该因子上升时该期限利率同向上行, 负值则相反; ③ 载荷绝对值最大的期限 = 该因子冲击的主要传导渠道; ④ 右侧表格的「解释方差」说明该因子能解释多少历史波动 —— 利率水平通常在 90% 以上, 意味着利率风险主要是水平风险, 期限结构风险占比较小。',
          use: '① 风险归因 —— 判断利率风险主要来自水平移动还是期限结构扭曲, 决定对冲工具选择 (利率期货 vs 久期/曲线工具); ② 情景解读 —— 解释某条情景曲线为什么长成那个形状; ③ 传导分析 —— 评估冲击对不同期限资产负债定价的影响差异。',
          warn: '因子基于历史标定区间拟合, 样本外极端市场 (如流动性危机) 下可能失真; 且因子间正交仅限样本内, 不代表结构性独立。'
        },
        curve: {
          summary: '同一月份下所有情景各自的完整收益率曲线 —— 直观对比曲线形态的分散程度',
          what: '固定在时间轴上的某一个月份 (顶部滑块可调), 把该月所有情景的整条曲线画在一起。每条线是一个独立情景, 横轴是期限 (1M~360M), 纵轴是该期限的收益率。',
          how: '① 看分散度 —— 曲线之间纵向拉得越开, 说明该月份的不确定性越高; ② 看形态 —— 若所有曲线同向上方倾斜, 属「平行上移」(整体重定价); 若有的陡有的平, 属「扭曲」(期限结构变化); ③ 看倒挂 —— 出现短端高于长端的曲线代表衰退或紧缩预期情景; ④ 哪段期限的曲线最分散, 风险就集中在那段。',
          use: '① 估值对冲 —— 按情景族为不同期限的资产负债做配比; ② 压力测试 —— 取最极端的曲线作为压力情景输入; ③ 融资成本区间 —— 估算未来各期限资金成本的分布区间, 供预算参考。',
          warn: '曲线条数可调 (5/10/20/50), 数量越多曲线越密; 各情景同概率, 不代表发生概率, 不能直接当作概率加权结果使用。'
        },
        band: {
          summary: '每个期限在 37 个月里的 P10–P90 区间 —— 衡量利率不确定性随时间的演化',
          what: '换一个视角: 不看「某个月有哪些情景」, 而看「每个期限的利率在时间上如何分布」。每个关注期限 (1/3/6/12/24/60/120/240/360 月) 一条带子, 横轴是 37 个月, 纵轴是收益率; 阴影带为 P10–P90 区间, 中间深色线是 P50 中位数。',
          how: '① 看带宽 —— 带子越宽说明该时点该期限的利率越不确定, 是风险的量化表达; ② 看中心线走势 —— 中位数持续向上或向下走, 是该期限的系统性方向 (不是噪声); ③ 看带宽随时间的变化 —— 先扩后收说明冲击后逐步回归历史中枢, 持续扩张说明不确定性在累积。',
          use: '① 流动性与融资规划 —— 找出融资成本最不确定的时点, 提前锁价或预留额度; ② 压力边界 —— P10 下沿可作为压力测试的利率输入 (比单取均值更保守); ③ 风险预算 —— 按带宽大小分配限额, 宽的期限给更多额度。',
          warn: '分位数来自有限的情景样本 (常见 50 条), P10/P90 属经验分位, 样本量小时分位估计本身有误差; 远期月份的不确定性必然大于近期, 属正常现象而非模型缺陷。'
        },
        term: {
          summary: '单个情景在 5 个代表月份的曲线演化 —— 判断是「整体重定价」还是「期限结构扭曲」',
          what: '固定某一个情景 (顶部「情景」输入框可切换), 把它在第 0 / 6 / 12 / 24 / 36 月的整条曲线叠在一起, 看这条路径上曲线形态如何演变。',
          how: '① 平行移动 —— 曲线整体上下平移而形状不变, 属纯水平冲击 (利率整体重定价), 久期缺口的影响最直接; ② 枢轴点移动 —— 短端与长端反向变动、曲线绕某点旋转, 属期限结构扭曲; ③ 陡峭化 / 平坦化 —— 曲线变陡或变平, 反映期限溢价的变化 (长端相对短端更贵或更便宜)。',
          use: '① 资产负债管理 —— 判断重定价型情景对净久期缺口的冲击幅度, 据此调整久期敞口; ② 情景分类 —— 把全部情景归类为「平移型 / 扭曲型」, 便于分组合并与压力测试排序; ③ 汇报沟通 —— 用一个情景的曲线演化向管理层讲清楚利率情景的具体故事。',
          warn: '仅展示指定的那一个情景; 换情景编号即可对比不同情景的演化路径, 建议结合图②看全族分布。'
        },
        factor: {
          summary: '情景生成过程中 3 个因子的时间路径 —— 揭示这个情景由哪个因子主导',
          what: '情景包不是直接「随机抽一条曲线」, 而是让 3 个因子 (利率水平 / 期限斜率 / 曲度) 各自做随机游走, 再合成为完整曲线。这张图画的就是这 3 条随机游走轨迹, 横轴是 37 个月, 纵轴是因子值 (0 = 历史中枢)。',
          how: '① 看主导因子 —— 哪条线振幅最大, 哪个因子主导这个情景; ② 看偏离幅度 —— 因子值离 0 越远说明越极端, 越接近 0 越接近历史常态; ③ 看时序 —— 是全程单向偏离 (持续性冲击) 还是中途拐头 (冲击后回落), 前者对资产负债久期的持续影响更久。',
          use: '① 情景解读 —— 一句话说清「这个情景是利率上行的 / 陡峭化的 / 衰退倒挂的」, 便于汇报与决策讨论; ② 合理性校验 —— 因子轨迹若超出历史经验范围, 需警惕该情景的极端程度; ③ 风险贡献分解 —— 把一个形态复杂的完整情景拆成 3 个可解释维度。',
          warn: '因子值是标准化后的偏离量, 无量纲, 只反映方向与相对幅度, 不能直接换算成基点; 路径由随机种子决定, 同一 seed 可复现。'
        }
      },
      // ===== 运行历史 =====
      runFilter: { schemeId: null, runType: '' },
      allRuns: [],
      runDialog: { visible: false, data: {} },
      // ===== 情景集 =====
      // ===== 缓存 =====
      // ===== ESG 场景工厂 · 桥接层 =====
      packages: [],
      generating: false,
      genForm: {
        source: 'CNYBOND',
        start_date: '2023-01-01',
        end_date: '2025-12-31',
        n_scenarios: 50,
        seed: 42,
        scheme_id: null
      },
      // 结果分析
      analysisPkgId: null,
      anaData: {},
      pcaFactors: [],
      pcaMeanCurve: [],
      anaCurveLimit: 10,
      anaMonth: 0,
      anaScenario: 0,
      pkgDetailDialog: { visible: false, data: null }
    }
  },

  computed: {
    // 字典映射
    STATUS_TYPES: () => ({ DRAFT: 'info', READY: 'success', ARCHIVED: 'warning' }),
    STATUS_LABELS: () => ({ DRAFT: '草稿', READY: '就绪', ARCHIVED: '归档' }),
    RUN_TYPES: () => ({ PCA_FIT: { label: 'PCA 拟合', type: 'primary' }, HJM_GENERATE: { label: 'HJM 生成', type: 'warning' }, SCENARIO_GENERATE: { label: '情景集', type: 'success' } })
  },

  mounted() {
    this.loadSchemes()
    this.loadCurveSources()
    this.loadPackages()
    this._onWinResize = () => this.resizeCharts()
    window.addEventListener('resize', this._onWinResize)
  },

  beforeDestroy() {
    if (this._onWinResize) window.removeEventListener('resize', this._onWinResize)
    if (this._ros) { this._ros.forEach(t => { try { t.ro.disconnect() } catch (e) { /* ignore */ } }); this._ros = [] }
    ;[this.pcaChart, this.curveFamilyChart, this.quantileChart, this.termStructureChart,
      this.factorChart, this.curveChart].forEach(c => { if (c) c.dispose() })
  },

  methods: {
    /** 返回空方案表单 (含默认值) */
    _emptySchemeForm() {
      return { schemeCode: '', schemeName: '', description: '', dataSource: 'ECB',
        startDate: '2024-01-01', endDate: '2025-12-31',
        nFactors: 3, nScenarios: 1000, nSteps: 120, seed: 42, status: 'DRAFT',
        maturitiesMonthsStr: '1,3,6,12,24,36,48,60,84,120,180,240,361',
        initialYieldsPctStr: '' }
    },
    /** 返回空曲线表单 (含默认值) */
    _emptyCurveForm() {
      return { curveDate: '', source: 'ECB', theta0: 0, theta1: 0, theta2: 0, theta3: 0, lambda1: 1, lambda2: 5, description: '' }
    },

    /**
     * <p>状态 → Element UI tag 类型</p>
     *
     * @param {string} s 状态 (DRAFT/READY/ARCHIVED)
     * @returns {string} tag 类型
     */
    statusType(s) { return this.STATUS_TYPES[s] || 'info' },
    /**
     * <p>状态 → 中文标签</p>
     *
     * @param {string} s 状态
     * @returns {string} 中文标签
     */
    statusLabel(s) { return this.STATUS_LABELS[s] || s },
    /**
     * <p>运行类型 → 中文标签</p>
     *
     * @param {string} t 类型 (PCA_FIT/HJM_GENERATE/SCENARIO_GENERATE)
     * @returns {string} 中文标签
     */
    runTypeLabel(t) { return this.RUN_TYPES[t] ? this.RUN_TYPES[t].label : t },
    /**
     * <p>运行类型 → tag 颜色</p>
     *
     * @param {string} t 类型
     * @returns {string} tag 类型
     */
    runTypeColor(t) { return this.RUN_TYPES[t] ? this.RUN_TYPES[t].type : 'info' },

    /** 重置方案筛选条件 */
    resetFilter() { this.schemeFilter = { keyword: '', status: '' }; this.loadSchemes() },

    // ===== 方案 =====
    /**
     * <p>按当前筛选条件加载方案分页</p>
     *
     * @returns {Promise<void>}
     */
    async loadSchemes() {
      this.loading.schemes = true
      try {
        const resp = await api.listSchemes({ ...this.schemeFilter, page: this.schemesResp.page, pageSize: this.schemesResp.pageSize })
        this.schemes = resp.items
        this.schemesResp.total = resp.total
      } catch (e) { this.$message.error('加载方案失败: ' + (e.message || '')) }
      finally { this.loading.schemes = false }
    },

    /**
     * <p>打开方案查看/编辑弹窗 (row 不传则新建)</p>
     *
     * @param {Object} [row] 方案行, 不传则新增
     * @returns {void}
     */
    openSchemeDialog(row) {
      if (row) {
        this.schemeDialog.viewOnly = true
        this.schemeDialog.id = row.id
        this.schemeDialog.form = {
          schemeCode: row.schemeCode, schemeName: row.schemeName, description: row.description || '',
          dataSource: row.dataSource, startDate: row.startDate, endDate: row.endDate,
          nFactors: row.nFactors, nScenarios: row.nScenarios, nSteps: row.nSteps, seed: row.seed, status: row.status,
          maturitiesMonthsStr: (row.maturitiesMonths || []).join(','),
          initialYieldsPctStr: (row.initialYieldsPct || []).join(',')
        }
      } else {
        this.schemeDialog.viewOnly = false
        this.schemeDialog.id = null
        this.schemeDialog.form = this._emptySchemeForm()
      }
      this.schemeDialog.visible = true
    },

    /**
     * <p>提交方案弹窗 (新增或更新), 自动把逗号字符串解析为数组</p>
     *
     * @returns {Promise<void>}
     */
    async submitScheme() {
      const f = this.schemeDialog.form
      if (!f.schemeCode || !f.schemeName) return this.$message.warning('方案代码/名称必填')
      const body = {
        schemeCode: f.schemeCode, schemeName: f.schemeName, description: f.description,
        dataSource: f.dataSource, startDate: f.startDate, endDate: f.endDate,
        nFactors: f.nFactors, nScenarios: f.nScenarios, nSteps: f.nSteps,
        seed: f.seed, status: f.status,
        maturitiesMonths: f.maturitiesMonthsStr.split(',').map(x => parseInt(x.trim())).filter(x => !isNaN(x))
      }
      if (f.initialYieldsPctStr) {
        body.initialYieldsPct = f.initialYieldsPctStr.split(',').map(x => parseFloat(x.trim())).filter(x => !isNaN(x))
      }
      try {
        if (this.schemeDialog.id) {
          await api.updateScheme(this.schemeDialog.id, body)
          this.$message.success('更新成功')
        } else {
          await api.createScheme(body)
          this.$message.success('创建成功')
        }
        this.schemeDialog.visible = false
        this.loadSchemes()
      } catch (e) { this.$message.error('保存失败: ' + (e.message || '')) }
    },

    /**
     * <p>打开克隆方案弹窗, 默认 code 加 _COPY 后缀, name 加 (副本)</p>
     *
     * @param {Object} row 源方案行
     * @returns {void}
     */
    openCloneDialog(row) {
      this.cloneDialog = { visible: true, srcId: row.id, newCode: row.schemeCode + '_COPY', newName: row.schemeName + ' (副本)' }
    },

    /**
     * <p>提交克隆方案</p>
     *
     * @returns {Promise<void>}
     */
    async submitClone() {
      if (!this.cloneDialog.newCode) return this.$message.warning('新方案代码必填')
      try {
        await api.cloneScheme(this.cloneDialog.srcId, {
          newSchemeCode: this.cloneDialog.newCode, newSchemeName: this.cloneDialog.newName
        })
        this.$message.success('克隆成功')
        this.cloneDialog.visible = false
        this.loadSchemes()
      } catch (e) { this.$message.error('克隆失败: ' + (e.message || '')) }
    },

    /**
     * <p>删除方案 (带 confirm 二次确认)</p>
     *
     * @param {Object} row 方案行
     * @returns {Promise<void>}
     */
    async onDeleteScheme(row) {
      try {
        await this.$confirm(`确定删除方案 ${row.schemeCode}?`, '警告', { type: 'warning' })
      } catch (e) { return }
      try {
        await api.deleteScheme(row.id)
        this.$message.success('删除成功')
        this.loadSchemes()
      } catch (e) { this.$message.error('删除失败: ' + (e.message || '')) }
    },

    /**
     * <p>一键演示: 走「🎬 情景生成」桥接引擎生成情景包, 完成后跳到「📊 结果分析」</p>
     *
     * @returns {Promise<void>}
     */
    async onQuickDemo() {
      try {
        await this.$confirm(
          '一键演示将用 CNYBOND 真实中债曲线生成一个情景包 (20 情景), 并跳转到结果分析。是否继续?',
          '确认', { type: 'info' }
        )
      } catch (e) { return }
      this.generating = true
      try {
        const r = await api.generatePackage({
          source: 'CNYBOND',
          start_date: '2023-01-01',
          end_date: '2025-12-31',
          n_scenarios: 20,
          seed: 42
        })
        const shape = (r && r.shape) || []
        this.$message.success(`演示完成: ${r.package_code} · ${shape.join('×')}`)
        await this.loadPackages()
        this.analysisPkgId = r.package_id
        this.activeTab = 'analysis'
        await this.onPkgChange(r.package_id)
      } catch (e) {
        this.$message.error('演示失败: ' + (e.message || ''))
      } finally {
        this.generating = false
      }
    },

    // ===== 曲线 =====
    /**
     * <p>加载曲线列表 (固定 pageSize=50)</p>
     *
     * @returns {Promise<void>}
     */
    async loadCurves() {
      this.loading.curves = true
      try {
        const resp = await api.listCurves({ ...this.curveFilter, page: 1, pageSize: 50 })
        this.curves = resp.items
      } catch (e) { this.$message.error('加载曲线失败: ' + (e.message || '')) }
      finally { this.loading.curves = false }
    },
    /** 加载曲线数据源汇总 (用于筛选下拉) */
    async loadCurveSources() {
      try {
        const r = await api.curveSources()
        this.curveSourcesItems = r.items || []
        // 曲线库只保留 CNYBOND 中债国债即期曲线
        const hit = this.curveSourcesItems.find(x => x.source === 'CNYBOND')
          || this.curveSourcesItems[0]
        if (hit) {
          this.restoreForm.source = hit.source
          // 曲线日自动跳到该源最新可用日, 避免落在无数据的日期上
          if (hit.maxDate) {
            this.restoreForm.curveDate = String(hit.maxDate).slice(0, 10)
            this.loadRestore()
          }
        }
      } catch (e) {}
    },

    /**
     * <p>切换曲线日 → 自动重新还原</p>
     *
     * @returns {void}
     */
    onRestoreDateChange() {
      if (this.restoreForm.curveDate) this.loadRestore()
    },

    /**
     * <p>查询原始曲线值 —— 中债即期点值, 不做参数还原</p>
     *
     * @returns {Promise<void>}
     */
    async loadRestore() {
      const { curveDate, source, tenorsStr } = this.restoreForm
      if (!curveDate) { this.$message.warning('请选择曲线日'); return }
      const tenors = String(tenorsStr || '').split(',').map(x => parseInt(x.trim(), 10)).filter(x => !isNaN(x))
      if (!tenors.length) { this.$message.warning('请填写期限, 如 1,3,6,12,60,120,360'); return }

      this.restoreLoading = true
      try {
        const r = await api.curveSpotRates(curveDate, { source, tenors })
        const item = (r && r.items && r.items[0]) || null
        if (!item) { this.$message.warning('该日期 / 数据源无曲线数据'); return }

        const pct = (item.ratesPct || []).map(v => v == null ? null : Number(v))
        const tenorsOut = item.tenorsMonths || tenors
        const shortV = pct[0]
        const longV = pct[pct.length - 1]
        const longLabel = tenorsOut.length ? (tenorsOut[tenorsOut.length - 1] >= 120
          ? Math.round(tenorsOut[tenorsOut.length - 1] / 12) + 'Y' : tenorsOut[tenorsOut.length - 1] + 'M') : '-'

        this.restoreStat = {
          short: shortV == null ? '-' : shortV.toFixed(4) + '%',
          long: longV == null ? '-' : longV.toFixed(4) + '%',
          longLabel,
          slope: (shortV == null || longV == null) ? '-' : (longV - shortV).toFixed(4) + '%',
          pointCount: (item.pointRows && item.pointRows.length) || pct.filter(v => v != null).length,
        }



        // 各期限明细: 优先取库里的点值行, 否则用查询结果
        if (item.pointRows && item.pointRows.length) {
          this.restorePointRows = item.pointRows.map(x => ({
            tenorMonths: x.tenorMonths,
            spotPercent: x.spotPercent,
            curveType: 'SPOT'
          }))
        } else {
          this.restorePointRows = tenorsOut.map((t, i) => ({
            tenorMonths: t,
            spotPercent: pct[i],
            curveType: 'SPOT'
          }))
        }

        this.$nextTick(this.renderCurve)
      } catch (e) {
        this.$message.error('曲线还原失败: ' + (e.message || ''))
      } finally {
        this.restoreLoading = false
      }
    },

     // ===== Run =====
     // ===== ESG 场景工厂 · 桥接层 =====

    /**
     * <p>加载情景包列表</p>
     *
     * @returns {Promise<void>}
     */
    async loadPackages() {
      this.loading.packages = true
      try {
        const r = await api.listPackages({ limit: 100 })
        this.packages = (r && r.items) || []
        // 未选中时自动选第一个, 便于直接进入结果分析
        if (!this.analysisPkgId && this.packages.length) {
          this.analysisPkgId = this.packages[0].id
          this.onPkgChange(this.analysisPkgId)
        }
      } catch (e) {
        this.$message.error('加载情景包失败: ' + (e.message || ''))
      } finally {
        this.loading.packages = false
      }
    },

    /**
     * <p>生成情景包 (桥接 citideepalm HJM 引擎)</p>
     *
     * @returns {Promise<void>}
     */
    async onGenerate() {
      if (!this.genForm.start_date || !this.genForm.end_date) {
        this.$message.warning('请填写起止日期')
        return
      }
      this.generating = true
      try {
        const payload = {
          source: this.genForm.source,
          start_date: this.genForm.start_date,
          end_date: this.genForm.end_date,
          n_scenarios: this.genForm.n_scenarios,
          seed: this.genForm.seed
        }
        const r = await api.generatePackage(payload, this.genForm.scheme_id)
        const shape = (r && r.shape) || []
        this.$message.success(
          `生成成功: ${r.package_code} · ${shape.join('×')} · 耗时 ${((r.duration_ms || 0) / 1000).toFixed(1)}s · PCA ${r.pca_rows} 行`
        )
        await this.loadPackages()
        this.analysisPkgId = r.package_id
        this.onPkgChange(r.package_id)
      } catch (e) {
        this.$message.error('生成失败: ' + (e.message || ''))
      } finally {
        this.generating = false
      }
    },

    /**
     * <p>查看情景包详情 (含 metadata 口径声明)</p>
     *
     * @param {Object} row 情景包行
     * @returns {Promise<void>}
     */
    async onPkgDetail(row) {
      try {
        const d = await api.getPackage(row.id)
        this.pkgDetailDialog = { visible: true, data: d }
      } catch (e) {
        this.$message.error('加载详情失败: ' + (e.message || ''))
      }
    },

    /**
     * <p>情景包下载 —— 导出 CSV 明细 / NPZ 数值包</p>
     *
     * <p>菜单命令: csv(全量 CSV) / npz(数值包) / csv1(仅第 1 个情景的 CSV)</p>
     *
     * @param {string} cmd 菜单命令
     * @param {Object} row 情景包行
     * @returns {Promise<void>}
     */
    async onPkgDownload(cmd, row) {
      const format = cmd === 'npz' ? 'npz' : 'csv'
      const scenarios = cmd === 'csv1' ? 1 : null
      const tip = format === 'csv'
        ? (scenarios === 1
            ? '正在生成第 1 个情景的 CSV, 请稍候…'
            : '正在生成全量 CSV (约 12MB / 数十万行), 视网络需十几秒…')
        : '正在生成 NPZ 数值包, 请稍候…'
      const loading = this.$loading({ lock: true, text: tip, background: '#fff' })
      try {
        const blob = await api.downloadPackage(row.id, format, scenarios)
        // 后端出错时也会返回 blob (内容是 JSON 错误体), 这里识别一下
        if (blob && blob.type && blob.type.indexOf('application/json') >= 0) {
          const txt = await blob.text()
          let msg = txt
          try { msg = (JSON.parse(txt).msg || JSON.parse(txt).error || txt) } catch (e) { /* 原样 */ }
          throw new Error(msg)
        }
        const filename = (row.packageCode || 'scenario') + '.' + format
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = filename
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        window.URL.revokeObjectURL(url)
        const size = blob && blob.size ? (blob.size / 1024 / 1024).toFixed(2) + ' MB' : '-'
        this.$message.success('已导出 ' + filename + ' (' + size + ')')
      } catch (e) {
        this.$message.error('导出失败: ' + (e.message || ''))
      } finally {
        loading.close()
      }
    },

    /**
     * <p>切换情景包 → 载入 PCA 与四视图</p>
     *
     * @param {number|string} pkgId 情景包 ID
     * @returns {Promise<void>}
     */
    async onPkgChange(pkgId) {
      this.anaMonth = 0
      this.anaScenario = 0
      await this.loadPca()
      await this.loadAnalysis()
    },

    /**
     * <p>点击「结果分析」→ 切到分析 Tab 并载入</p>
     *
     * @param {Object} row 情景包行
     * @returns {Promise<void>}
     */
    async onAnalyze(row) {
      this.analysisPkgId = row.id
      this.activeTab = 'analysis'
      await this.onPkgChange(row.id)
    },

    /**
     * <p>加载 PCA 因子 (从库读, 不解析 .pt)</p>
     *
     * @returns {Promise<void>}
     */
    async loadPca() {
      if (!this.analysisPkgId) return
      try {
        const r = await api.getPackagePca(this.analysisPkgId)
        this.pcaFactors = (r && r.factors) || []
        this.pcaMeanCurve = (r && r.mean_curve) || []
        this.$nextTick(this.renderPca)
      } catch (e) {
        this.pcaFactors = []
        this.pcaMeanCurve = []
      }
    },

    /**
     * <p>加载利率情景四视图 (实时解析 market.pt)</p>
     *
     * @returns {Promise<void>}
     */
    async loadAnalysis() {
      if (!this.analysisPkgId) return
      this.loading.analysis = true
      try {
        const r = await api.getPackageScenarios(this.analysisPkgId, {
          curve_limit: this.anaCurveLimit,
          month: this.anaMonth,
          scenario: this.anaScenario
        })
        this.anaData = r || {}
        this.$nextTick(this.renderAnalysis)
      } catch (e) {
        this.$message.error('情景解析失败: ' + (e.message || ''))
      } finally {
        this.loading.analysis = false
      }
    },

    /**
     * <p>展开/收起业务说明</p>
     *
     * @param {string} key 图标识 (pca/curve/band/term/factor)
     * @returns {void}
     */
    toggleHelp(key) {
      this.helpOpen[key] = !this.helpOpen[key]
    },

    /**
     * <p>展开/收起业务说明</p>
     *
     * @param {string} key 图标识 (pca/curve/band/term/factor)
     * @returns {void}
     */
    toggleHelp(key) {
      this.helpOpen[key] = !this.helpOpen[key]
    },

    /**
     * <p>统一 resize 所有图表 (窗口尺寸变化 / 布局未稳定时)</p>
     *
     * @returns {void}
     */
    resizeCharts() {
      ;[this.pcaChart, this.curveFamilyChart, this.quantileChart, this.termStructureChart,
        this.factorChart, this.curveChart].forEach(c => { if (c) { try { c.resize() } catch (e) { /* ignore */ } } })
    },

    /**
     * <p>监听图表容器尺寸变化并自动 resize</p>
     *
     * <p>el-col 的实际宽度在布局完成后才确定, init 时 ECharts 拿到的是偏小的初始宽度
     * (实测 551px 容器只拿到 100px canvas)。用 ResizeObserver 监听容器,
     * 宽度稳定后自动纠正 —— 比 nextTick/setTimeout 可靠。</p>
     *
     * @param {HTMLElement} el 容器元素
     * @param {Object} chart ECharts 实例
     * @returns {void}
     */
    observeChart(el, chart) {
      if (!el || !chart) return
      // ① 立即纠正宽度: init 时容器宽度可能未定, ECharts 会退化成 100px 默认值
      this.$nextTick(() => { try { chart.resize() } catch (e) { /* ignore */ } })
      setTimeout(() => { try { chart.resize() } catch (e) { /* ignore */ } }, 120)

      // ② 每个图表独立 ResizeObserver —— 不能共用一个, 否则回调闭包只捕获
      //    首次传入的 chart, 其余图表的 resize 会作用在错的实例上
      if (typeof ResizeObserver === 'undefined') return
      if (!this._ros) this._ros = []
      // 同一容器重复观察时先断开旧的, 避免回调叠加
      this._ros = this._ros.filter(t => {
        if (t.el === el) { try { t.ro.disconnect() } catch (e) { /* ignore */ } }
        return t.el !== el
      })
      const ro = new ResizeObserver(() => { try { chart.resize() } catch (e) { /* ignore */ } })
      ro.observe(el)
      this._ros.push({ el, ro, chart })
    },

    /**
     * <p>渲染中债即期收益率曲线图</p>
     *
     * @returns {Promise<void>}
     */
    async renderCurve() {
      const el = this.$refs.curveChart
      if (!el) return
      const echarts = await import('echarts')
      if (this.curveChart) this.curveChart.dispose()
      const chart = echarts.init(el)
      this.curveChart = chart

      const rows = this.restorePointRows || []
      const data = rows.map(r => ({
        value: [r.tenorMonths, r.spotPercent == null ? null : Number(r.spotPercent)],
        itemStyle: { color: '#13c2c2' }
      }))

      chart.setOption({
        tooltip: {
          trigger: 'axis',
          formatter: (params) => {
            const p = params[0]
            return '期限 ' + p.value[0] + ' 月<br/><b>' + Number(p.value[1]).toFixed(4) + '%</b>'
          }
        },
        grid: { left: 62, right: 24, top: 24, bottom: 40 },
        xAxis: {
          type: 'category',
          boundaryGap: false,
          data: rows.map(r => r.tenorMonths + 'M'),
          name: '期限(月)',
          nameLocation: 'middle',
          nameGap: 26,
          nameTextStyle: { fontSize: 10 },
          axisLabel: { fontSize: 10 }
        },
        yAxis: {
          type: 'value',
          name: '利率 (%)',
          nameTextStyle: { fontSize: 10 },
          axisLabel: { fontSize: 10, formatter: v => v.toFixed(2) + '%' }
        },
        series: [{
          type: 'line',
          data,
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          lineStyle: { width: 2.5, color: '#13c2c2' },
          itemStyle: { color: '#13c2c2' },
          areaStyle: { color: 'rgba(19,194,194,0.10)' }
        }]
      })
      this.observeChart(el, chart)
    },

    /**
     * <p>渲染 PCA 图 (解释方差柱状 + 载荷曲线 + 中心路径)</p>
     *
     * @returns {Promise<void>}
     */
    async renderPca() {
      const el = this.$refs.pcaChart
      if (!el || !this.pcaFactors.length) return
      const echarts = await import('echarts')
      if (this.pcaChart) this.pcaChart.dispose()
      const chart = echarts.init(el)
      this.pcaChart = chart
      this.observeChart(el, chart)

      const colors = ['#0B6FF2', '#00A870', '#F6903D', '#8B5CF6', '#E34D59']
      const nTenors = (this.pcaFactors[0] && this.pcaFactors[0].loadings || []).length
      const series = []

      // ① 各因子载荷曲线 (量级与中心路径可比, 同轴绘制)
      this.pcaFactors.forEach((f, i) => {
        series.push({
          type: 'line',
          name: (f.label || ('F' + f.index)) + ' 载荷',
          smooth: true,
          symbol: 'none',
          lineStyle: { width: 2 },
          itemStyle: { color: colors[i % colors.length] },
          data: (f.loadings || []).map(v => Number(v))
        })
      })

      // ② PCA 中心路径 (平均收益率曲线)
      const mean = this.pcaMeanCurve || []
      if (mean.length) {
        series.push({
          type: 'line',
          name: '平均收益率 (中心路径)',
          smooth: true,
          symbol: 'none',
          lineStyle: { width: 2.4, type: 'dashed' },
          itemStyle: { color: '#8B5CF6' },
          data: mean.map(v => Number(v))
        })
      }

      chart.setOption({
        tooltip: { trigger: 'axis' },
        legend: { bottom: 0, textStyle: { fontSize: 10 }, itemWidth: 14, itemHeight: 8 },
        grid: { left: 58, right: 24, top: 22, bottom: 52, containLabel: false },
        xAxis: {
          type: 'category',
          boundaryGap: false,
          data: Array.from({ length: nTenors }, (_, i) => i + 1),
          name: '期限(月)',
          nameTextStyle: { fontSize: 10 },
          axisLabel: {
            fontSize: 10,
            // 每 24 个月一个刻度 (1/3/5/7/9/11/13/15/17 年)
            interval: (idx) => idx % 24 === 0,
            formatter: (v) => v + 'M'
          }
        },
        yAxis: {
          type: 'value',
          name: '载荷 / 收益率',
          nameTextStyle: { fontSize: 10 },
          axisLabel: { fontSize: 10 }
        },
        series
      })
    },

    /**
     * <p>渲染利率情景四视图</p>
     *
     * @returns {Promise<void>}
     */
    async renderAnalysis() {
      const elFam = this.$refs.curveFamilyChart
      const elQb = this.$refs.quantileChart
      const elTs = this.$refs.termStructureChart
      const elFa = this.$refs.factorChart
      if (!elFam || !elQb || !elTs || !elFa) return
      const echarts = await import('echarts')
      const d = this.anaData || {}
      const cf = d.curve_family || {}
      const qb = d.quantile_band || {}
      const ts = d.term_structure || {}
      const fs = d.factor_series || {}
      const colors = ['#0B6FF2', '#00A870', '#F6903D', '#8B5CF6', '#E34D59', '#14C9C9', '#F7BA1E', '#7A5AF8', '#2ED9A0', '#F2557A']
      const pct = v => Number((Number(v) * 100).toFixed(3))

      // ② 曲线族
      if (this.curveFamilyChart) this.curveFamilyChart.dispose()
      const cFam = echarts.init(elFam)
      this.curveFamilyChart = cFam
      this.observeChart(elFam, cFam)
      cFam.setOption({
        tooltip: { trigger: 'axis' },
        legend: { top: 0, textStyle: { fontSize: 10 } },
        grid: { left: 58, right: 24, top: 32, bottom: 34 },
        xAxis: { type: 'category', data: (cf.tenors || []), name: '期限(月)', nameTextStyle: { fontSize: 10 }, axisLabel: { fontSize: 10 } },
        yAxis: { type: 'value', name: '收益率 %', nameTextStyle: { fontSize: 10 }, axisLabel: { fontSize: 10, formatter: v => v.toFixed(2) } },
        series: (cf.curves || []).map((c, i) => ({
          name: '情景#' + ((cf.scenario_ids || [])[i] ?? i),
          type: 'line', smooth: true, symbol: 'none',
          lineStyle: { width: 1.4 },
          itemStyle: { color: colors[i % colors.length] },
          data: c.map(pct)
        }))
      })

      // ③ 分位数带
      if (this.quantileChart) this.quantileChart.dispose()
      const cQb = echarts.init(elQb)
      this.quantileChart = cQb
      this.observeChart(elQb, cQb)
      // 分位数带: 每个期限 3 个 series
      //   ① __base-k  底座 = P10 (不填充, 不可交互)
      //   ② P10-P90   填充 = P90 - P10, 与底座同 stack → 填充区恰为 P10→P90
      //   ③ P50       中位数线 (画在最上层)
      // ⚠️ 早期实现只给了差值没有底座, ECharts 从 y=0 起填充, 画成「0→差值」的灰块,
      //    位置完全错 (360M 应在 1.78%~2.96%, 实际画在 0~1.18%)。
      const qSeries = []
      const qKeys = Object.keys(qb.series || {})
      const qLegend = []
      // 长周期先画 (下层), 短周期后画 (上层) —— 短端窄带不被长端宽带盖住
      const qOrdered = [...qKeys].sort((a, b) => Number(b) - Number(a))
      qOrdered.forEach((k) => {
        const s = qb.series[k]
        const col = colors[qKeys.indexOf(k) % colors.length]
        const p10 = (s.p10 || []).map(pct)
        const p50 = (s.p50 || []).map(pct)
        const p90 = (s.p90 || []).map(pct)
        // ① 底座
        qSeries.push({
          name: '__base-' + k, type: 'line', stack: 'band-' + k, symbol: 'none',
          lineStyle: { width: 0 }, itemStyle: { color: col },
          areaStyle: { color: col, opacity: 0 },
          silent: true, tooltip: { show: false }, legendHoverLink: false,
          data: p10
        })
        // ② 带子
        qSeries.push({
          name: 'P10-P90 · ' + k + 'M', type: 'line', stack: 'band-' + k, symbol: 'none',
          lineStyle: { width: 0 }, itemStyle: { color: col },
          areaStyle: { color: col, opacity: 0.16 },
          silent: true, tooltip: { show: false },
          data: p90.map((v, i) => (p10[i] == null ? null : v - p10[i]))
        })
        // ③ 中位数线
        qSeries.push({
          name: 'P50 · ' + k + 'M', type: 'line', smooth: true, symbol: 'none',
          lineStyle: { width: 1.8 }, itemStyle: { color: col },
          data: p50
        })
        qLegend.push('P50 · ' + k + 'M')
      })
      cQb.setOption({
        tooltip: { trigger: 'axis' },
        legend: { top: 0, textStyle: { fontSize: 10 }, data: qLegend },
        grid: { left: 58, right: 24, top: 32, bottom: 34 },
        xAxis: { type: 'category', data: (qb.months || []), name: '月份', nameTextStyle: { fontSize: 10 }, axisLabel: { fontSize: 10 } },
        yAxis: { type: 'value', scale: true, name: '收益率 %', nameTextStyle: { fontSize: 10 }, axisLabel: { fontSize: 10, formatter: v => v.toFixed(2) } },
        series: qSeries
      })

      // ④ 期限结构
      if (this.termStructureChart) this.termStructureChart.dispose()
      const cTs = echarts.init(elTs)
      this.termStructureChart = cTs
      this.observeChart(elTs, cTs)
      const tsMonths = ts.months || []
      cTs.setOption({
        tooltip: { trigger: 'axis' },
        legend: { top: 0, textStyle: { fontSize: 10 } },
        grid: { left: 58, right: 24, top: 32, bottom: 34 },
        xAxis: { type: 'category', data: (ts.tenors || []), name: '期限(月)', nameTextStyle: { fontSize: 10 }, axisLabel: { fontSize: 10 } },
        yAxis: { type: 'value', name: '收益率 %', nameTextStyle: { fontSize: 10 }, axisLabel: { fontSize: 10, formatter: v => v.toFixed(2) } },
        series: tsMonths.map((m, i) => ({
          name: 'M' + m,
          type: 'line', smooth: true, symbol: 'none',
          lineStyle: { width: 1.8 },
          itemStyle: { color: colors[i % colors.length] },
          data: ((ts.curves || {})[String(m)] || []).map(pct)
        }))
      })

      // ⑤ 因子序列
      if (this.factorChart) this.factorChart.dispose()
      const cFa = echarts.init(elFa)
      this.factorChart = cFa
      this.observeChart(elFa, cFa)
      cFa.setOption({
        tooltip: { trigger: 'axis' },
        legend: { top: 0, textStyle: { fontSize: 10 } },
        grid: { left: 56, right: 20, top: 32, bottom: 34 },
        xAxis: { type: 'category', data: (fs.months || []), name: '月份', nameTextStyle: { fontSize: 10 }, axisLabel: { fontSize: 10 } },
        yAxis: { type: 'value', name: '因子值', nameTextStyle: { fontSize: 10 }, axisLabel: { fontSize: 10 } },
        series: (fs.names || []).map((nm, i) => ({
          name: nm, type: 'line', smooth: true, symbol: 'none',
          lineStyle: { width: 1.8 },
          itemStyle: { color: colors[i % colors.length] },
          data: ((fs.values || [])[i] || [])
        }))
      })
    },

    /**
     * <p>小数 → 百分比字符串</p>
     *
     * @param {number} v 小数 (如 0.017)
     * @returns {string} 如 "1.705%"
     */
    fmtPct(v) {
      if (v == null) return '-'
      return (Number(v) * 100).toFixed(3) + '%'
    },
    /**
     * <p>字节数 → 可读大小</p>
     *
     * @param {number} b 字节
     * @returns {string} 如 "1.1 MB"
     */
    fmtBytes(b) {
      if (b == null) return '-'
      const u = ['B', 'KB', 'MB', 'GB']
      let i = 0; let n = Number(b)
      while (n >= 1024 && i < u.length - 1) { n /= 1024; i++ }
      return n.toFixed(i === 0 ? 0 : 1) + ' ' + u[i]
    },
    /**
     * <p>PCA 因子含义说明</p>
     *
     * @param {string} label 因子标签
     * @returns {string} 说明
     */
    factorDesc(label) {
      // 后端标签格式为「英文 空格 中文」(如 level 水平), 这里做兼容匹配
      const map = {
        '利率水平': '整体利率中枢的平移方向 —— 反映全曲线上下移动',
        '期限斜率': '短端与长端利差的变化方向 —— 反映曲线陡峭化/平坦化',
        '曲度': '曲线中段弯曲程度的变化方向 —— 反映中段形态扭曲'
      }
      if (!label) return '—'
      if (map[label]) return map[label]
      // 兼容 "level 水平" / "slope 斜率" / "curvature 曲率" 等带英文前缀的标签
      for (const key of Object.keys(map)) {
        if (label.indexOf(key) >= 0) return map[key]
      }
      const enMap = {
        level: '整体利率中枢的平移方向 —— 反映全曲线上下移动',
        slope: '短端与长端利差的变化方向 —— 反映曲线陡峭化/平坦化',
        curvature: '曲线中段弯曲程度的变化方向 —— 反映中段形态扭曲'
      }
      const en = String(label).toLowerCase()
      for (const key of Object.keys(enMap)) {
        if (en.indexOf(key) >= 0) return enMap[key]
      }
      return '—'
    }
  },

  watch: {
    activeTab(v) {
      if (v === 'curves') this.loadCurves()
      else if (v === 'runs') this.loadAllRuns()
      else if (v === 'scenarios') this.loadScenarios()
      else if (v === 'generate') this.loadPackages()
      else if (v === 'analysis') { this.loadPackages(); this.$nextTick(this.renderAnalysis) }
    },
    anaCurveLimit() { this.loadAnalysis() },
    anaMonth() { this.loadAnalysis() },
    anaScenario() { this.loadAnalysis() }
  }
}
</script>

<style scoped>
.esg-page { padding: 12px; }
.pager { text-align: right; margin-top: 12px; }
.cache-pre { background: #f5f5f5; padding: 12px; font-size: 12px; max-height: 600px; overflow: auto; }
.stats-chart { width: 100%; height: 280px; margin-bottom: 12px; }

/* ===== 单日曲线还原 ===== */
.restore-card { margin-bottom: 12px; }
.restore-stats { margin: 4px 0 12px; }
.stat-label { font-size: 11px; color: #8f959e; }
.stat-value { font-size: 16px; font-weight: 600; color: var(--text-primary, #1f2329); margin-top: 2px; }
.curve-chart { width: 100%; height: 300px; }
.param-title { font-size: 12.5px; font-weight: 600; margin: 10px 0 6px; color: var(--text-primary, #1f2329); }
.param-desc { font-size: 11.5px; color: #8f959e; line-height: 1.7; padding: 8px 4px; }

/* ===== ESG 场景工厂 · 桥接层 ===== */
.legacy-hint { font-size: 11px; color: #F6903D; }
.gen-card { margin-bottom: 12px; }
.gen-title { font-weight: 600; font-size: 13px; color: var(--text-primary, #1f2329); }
.gen-note { margin-left: 10px; font-size: 11px; color: #8f959e; }
.pkg-table { margin-top: 2px; }
.ana-toolbar { margin: 12px 0; align-items: center; }
.ana-card { margin-bottom: 12px; }
.ana-title { font-weight: 600; font-size: 13px; color: var(--text-primary, #1f2329); }
.ana-note { margin-left: 10px; font-size: 11px; color: #8f959e; }
.ana-chart { width: 100%; }

/* ===== 结果分析 · 业务说明 ===== */
.ana-help { margin: 0 0 10px; border: 1px solid #e5e6eb; border-radius: 4px; background: #f7f8fa; }
.ana-help-head { display: flex; align-items: flex-start; padding: 7px 10px; cursor: pointer; user-select: none; }
.ana-help-head:hover { background: #eef1f6; }
.ana-help-head > i.el-icon-question { color: #0B6FF2; margin: 2px 7px 0 0; font-size: 13px; flex-shrink: 0; }
.ana-help-sum { flex: 1; font-size: 12px; line-height: 1.6; color: #1f2329; }
.ana-help-arrow { color: #8f959e; margin: 2px 0 0 8px; transition: transform .2s; flex-shrink: 0; }
.ana-help-arrow.is-open { transform: rotate(90deg); }
.ana-help-body { padding: 2px 10px 10px; border-top: 1px solid #e5e6eb; background: #fff; }
.ana-help-row { display: flex; margin-top: 8px; font-size: 12px; line-height: 1.75; }
.ana-help-k { flex-shrink: 0; width: 52px; color: #0B6FF2; font-weight: 600; }
.ana-help-v { flex: 1; color: #4e5969; }
.ana-help-warn .ana-help-k { color: #F6903D; }
.ana-help-warn .ana-help-v { color: #646a73; }

/* ===== 结果分析 · 业务说明 ===== */
.ana-help { margin: 0 0 10px; border: 1px solid #e5e6eb; border-radius: 4px; background: #f7f8fa; }
.ana-help-head { display: flex; align-items: flex-start; padding: 7px 10px; cursor: pointer; user-select: none; }
.ana-help-head:hover { background: #eef1f6; }
.ana-help-head > i.el-icon-question { color: #0B6FF2; margin: 2px 7px 0 0; font-size: 13px; flex-shrink: 0; }
.ana-help-sum { flex: 1; font-size: 12px; line-height: 1.6; color: #1f2329; }
.ana-help-arrow { color: #8f959e; margin: 2px 0 0 8px; transition: transform .2s; flex-shrink: 0; }
.ana-help-arrow.is-open { transform: rotate(90deg); }
.ana-help-body { padding: 2px 10px 10px; border-top: 1px solid #e5e6eb; background: #fff; }
.ana-help-row { display: flex; margin-top: 8px; font-size: 12px; line-height: 1.75; }
.ana-help-k { flex-shrink: 0; width: 52px; color: #0B6FF2; font-weight: 600; }
.ana-help-v { flex: 1; color: #4e5969; }
.ana-help-warn .ana-help-k { color: #F6903D; }
.ana-help-warn .ana-help-v { color: #646a73; }
.ana-label { margin: 0 6px 0 12px; font-size: 12px; color: #646a73; }
.ana-val { font-size: 12px; color: #0B6FF2; font-weight: 600; min-width: 34px; display: inline-block; }
.pkg-meta-title { margin: 14px 0 6px; font-size: 12.5px; font-weight: 600; color: var(--text-primary, #1f2329); }
.pkg-meta { background: #f5f5f5; padding: 12px; font-size: 11.5px; max-height: 320px; overflow: auto; border-radius: 4px; }

/* 文字按钮下拉触发器（克制蓝） */
.el-dropdown-link {
  display: inline-block;
  cursor: pointer;
  color: #606266;
  font-size: 12px;
  padding: 0 4px;
  user-select: none;
}
.el-dropdown-link:hover { color: var(--el-color-primary, #0B6FF2); }
.link-primary { color: var(--el-color-primary, #0B6FF2); }
.link-primary i { margin-right: 2px; }
</style>