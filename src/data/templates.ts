import type { MindDocument } from '../types/mindmap';
import { createId, createNode } from '../utils/tree';

export function createStarterDocuments(): MindDocument[] {
  const now = Date.now();

  const welcomeDoc: MindDocument = {
    id: 'doc_vein_guide',
    title: 'Vein 脉络 · 思维工作流',
    layout: 'mindmap',
    themeId: 'paper',
    curveStyle: 'tapered',
    rainbowBranches: true,
    compactMode: false,
    createdAt: now - 3600_000 * 4,
    updatedAt: now - 120_000,
    root: createNode('Vein 脉络 · 思维工作流', {
      id: 'root_welcome',
      note: '融合 XMind 视觉导图与幕布大纲笔记，让灵感自然生长为结构。',
      children: [
        createNode('双视图实时联动', {
          side: 'right',
          icon: 'bulb',
          note: '顶部切换「导图 / 分屏 / 大纲」，一处编辑，两处同步呈现',
          children: [
            createNode('思维导图模式', {
              tags: ['XMind'],
              note: '无限画布、流畅贝塞尔曲线、缩放与缩略图导航',
            }),
            createNode('幕布大纲模式', {
              tags: ['幕布'],
              note: '沉浸式文档排版，Tab 缩进、Shift+Tab 升级、点击圆点聚焦分支',
            }),
            createNode('分屏同屏对照', {
              checked: true,
              note: '左侧高速键入大纲，右侧实时预览导图结构',
            }),
          ],
        }),
        createNode('高效键盘流', {
          side: 'right',
          priority: 1,
          children: [
            createNode('Tab 添加子主题 · Enter 添加同级', {
              checked: true,
            }),
            createNode('方向键空间漫游 · Alt+↑↓ 调整顺序', {
              checked: false,
            }),
            createNode('Cmd/Ctrl + K 唤起全局命令与搜索', {
              tags: ['效率'],
            }),
            createNode('按 F 键聚焦当前分支（演说/专注）', {
              note: '支持面包屑逐层回退，梳理复杂项目游刃有余',
            }),
          ],
        }),
        createNode('视觉与结构表达', {
          side: 'left',
          icon: 'star',
          children: [
            createNode('四种专业结构', {
              note: '思维导图、向右逻辑图、组织架构图、树状大纲',
            }),
            createNode('五套精选主题', {
              note: '素纸经典、墨玉商务、森野自然、简黑专注、极简线稿',
            }),
            createNode('丰富的节点标记', {
              priority: 2,
              progress: 75,
              tags: ['优先级', '进度环'],
            }),
          ],
        }),
        createNode('自由流转与导出', {
          side: 'left',
          icon: 'rocket',
          children: [
            createNode('导出高清 PNG / 矢量 SVG', {
              checked: true,
            }),
            createNode('导入导出 Markdown 与 OPML', {
              note: '无缝兼容 XMind、幕布、Obsidian 等常用工具',
            }),
            createNode('纯本地自动保存', {
              note: '数据保存在浏览器本地，打开即用，隐私安全',
            }),
          ],
        }),
      ],
    }),
  };

  const productDoc: MindDocument = {
    id: 'doc_product_roadmap',
    title: 'AI 产品从 0 到 1 规划',
    layout: 'logic',
    themeId: 'business',
    curveStyle: 'orthogonal',
    rainbowBranches: true,
    compactMode: false,
    createdAt: now - 86400_000 * 2,
    updatedAt: now - 3600_000 * 2,
    root: createNode('AI 产品从 0 到 1 规划', {
      id: 'root_product',
      note: 'Q3 核心版本立项与研发节奏梳理',
      children: [
        createNode('用户洞察与定位', {
          priority: 1,
          progress: 100,
          children: [
            createNode('高频痛点验证', {
              checked: true,
              note: '访谈 20 位知识工作者，确认信息碎片化与整理耗时问题',
            }),
            createNode('核心差异化价值', {
              checked: true,
              tags: ['定位'],
              note: '极低启动门槛 + 结构化输出，3 秒内生成可用草稿',
            }),
          ],
        }),
        createNode('MVP 功能矩阵', {
          priority: 1,
          progress: 75,
          children: [
            createNode('多模态输入与结构解析', {
              checked: true,
            }),
            createNode('实时协同与版本回溯', {
              checked: false,
              tags: ['P0'],
            }),
            createNode('一键导出演示文稿', {
              checked: false,
              tags: ['增长点'],
            }),
          ],
        }),
        createNode('技术架构与评测', {
          priority: 2,
          progress: 50,
          children: [
            createNode('延迟优化：首字响应 < 600ms', {
              icon: 'fire',
            }),
            createNode('自动化评测集（200+ 真实用例）', {
              note: '覆盖准确率、结构完整度与格式稳定性',
            }),
          ],
        }),
        createNode('冷启动与增长策略', {
          priority: 3,
          progress: 25,
          children: [
            createNode('精选模板广场（SEO + 社区裂变）'),
            createNode('早期种子用户共创群'),
          ],
        }),
      ],
    }),
  };

  const readingDoc: MindDocument = {
    id: 'doc_reading_notes',
    title: '《思考，快与慢》读书笔记',
    layout: 'mindmap',
    themeId: 'botanical',
    curveStyle: 'tapered',
    rainbowBranches: true,
    compactMode: false,
    createdAt: now - 86400_000 * 5,
    updatedAt: now - 86400_000,
    root: createNode('《思考，快与慢》', {
      id: 'root_reading',
      note: '丹尼尔·卡尼曼 · 行为经济学与人类决策心理经典',
      children: [
        createNode('双系统认知模型', {
          side: 'right',
          icon: 'bulb',
          children: [
            createNode('系统 1：快思考', {
              tags: ['直觉'],
              note: '无意识、自动运行、省力，擅长联想与模式识别，但易受偏见影响',
            }),
            createNode('系统 2：慢思考', {
              tags: ['理性'],
              note: '需要主动集中注意力，负责复杂计算与逻辑校验，但天生「懒惰」',
            }),
          ],
        }),
        createNode('常见启发法与认知偏见', {
          side: 'right',
          icon: 'warning',
          children: [
            createNode('可得性启发法', {
              note: '人们倾向于根据记忆中提取实例的难易程度来判断事件概率',
            }),
            createNode('锚定效应', {
              note: '初始参考值会深刻影响后续估算，即便该数值完全随机',
            }),
            createNode('光环效应', {
              note: '对某人或某事单一维度的好感，会无意识放大对整体的正面评价',
            }),
          ],
        }),
        createNode('前景理论与风险决策', {
          side: 'left',
          icon: 'bookmark',
          children: [
            createNode('损失厌恶', {
              priority: 1,
              note: '失去带来的痛苦大约是同等收获带来愉悦感的 2 倍',
            }),
            createNode('框架效应', {
              note: '同一事实用「存活率 90%」与「死亡率 10%」表述，会引发截然不同的选择',
            }),
          ],
        }),
        createNode('两个自我与幸福感', {
          side: 'left',
          icon: 'heart',
          children: [
            createNode('体验自我 vs 记忆自我'),
            createNode('峰终定律', {
              note: '我们对一段经历的整体评价，几乎完全由「峰值体验」和「结尾时刻」决定',
            }),
          ],
        }),
      ],
    }),
  };

  return [welcomeDoc, productDoc, readingDoc];
}

export interface TemplatePreset {
  id: string;
  name: string;
  desc: string;
  create: () => MindDocument;
}

export const TEMPLATE_PRESETS: TemplatePreset[] = [
  {
    id: 'blank',
    name: '空白思维导图',
    desc: '从中心主题出发，自由发散灵感',
    create: () => {
      const now = Date.now();
      return {
        id: createId('doc'),
        title: '未命名思维导图',
        layout: 'mindmap',
        themeId: 'paper',
        curveStyle: 'tapered',
        rainbowBranches: true,
        compactMode: false,
        createdAt: now,
        updatedAt: now,
        root: createNode('中心主题', {
          children: [
            createNode('分支主题 1', { side: 'right' }),
            createNode('分支主题 2', { side: 'right' }),
            createNode('分支主题 3', { side: 'left' }),
          ],
        }),
      };
    },
  },
  {
    id: 'meeting',
    name: '会议纪要与行动项',
    desc: '适合项目周会、同步进度与待办拆解',
    create: () => {
      const now = Date.now();
      return {
        id: createId('doc'),
        title: '项目周会纪要',
        layout: 'logic',
        themeId: 'business',
        curveStyle: 'orthogonal',
        rainbowBranches: true,
        compactMode: false,
        createdAt: now,
        updatedAt: now,
        root: createNode('项目周会纪要', {
          note: '参会人 · 日期 · 核心议题',
          children: [
            createNode('本周进展同步', {
              children: [
                createNode('已完成核心功能联调', { checked: true }),
                createNode('完成设计稿评审', { checked: true }),
              ],
            }),
            createNode('风险与阻塞项', {
              priority: 1,
              children: [
                createNode('待确认第三方接口限流策略', { note: '负责人：后端团队' }),
              ],
            }),
            createNode('下周行动项 (Action Items)', {
              children: [
                createNode('完成灰度发布方案', { checked: false, priority: 1 }),
                createNode('补充监控告警看板', { checked: false, priority: 2 }),
              ],
            }),
          ],
        }),
      };
    },
  },
  {
    id: 'org',
    name: '组织架构与职责',
    desc: '自上而下的组织层级与分工视图',
    create: () => {
      const now = Date.now();
      return {
        id: createId('doc'),
        title: '团队组织架构',
        layout: 'org',
        themeId: 'business',
        curveStyle: 'orthogonal',
        rainbowBranches: true,
        compactMode: false,
        createdAt: now,
        updatedAt: now,
        root: createNode('产品研发中心', {
          children: [
            createNode('产品与设计部', {
              children: [createNode('核心产品组'), createNode('交互与视觉组')],
            }),
            createNode('工程技术部', {
              children: [createNode('前端与体验组'), createNode('平台架构组')],
            }),
            createNode('增长与运营部', {
              children: [createNode('内容社区组'), createNode('客户成功组')],
            }),
          ],
        }),
      };
    },
  },
  {
    id: 'study',
    name: '知识体系大纲',
    desc: '经典幕布风格，适合课程学习与书籍拆解',
    create: () => {
      const now = Date.now();
      return {
        id: createId('doc'),
        title: '主题学习笔记',
        layout: 'tree',
        themeId: 'botanical',
        curveStyle: 'orthogonal',
        rainbowBranches: true,
        compactMode: false,
        createdAt: now,
        updatedAt: now,
        root: createNode('主题学习笔记', {
          note: '用自己的语言重新组织核心概念',
          children: [
            createNode('一、核心概念与背景', {
              children: [
                createNode('解决什么核心问题？'),
                createNode('关键定义与边界条件'),
              ],
            }),
            createNode('二、底层原理拆解', {
              children: [
                createNode('模块 1：输入与预处理'),
                createNode('模块 2：核心机制'),
              ],
            }),
            createNode('三、实践案例与复盘', {
              children: [
                createNode('可复用的经验清单', { checked: false }),
              ],
            }),
          ],
        }),
      };
    },
  },
];
