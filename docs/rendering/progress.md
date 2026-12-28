# 预览升级任务状态

主线为 [Fork PR 1](https://github.com/PengZirong/PetitMaker/pull/1)，分支 feat/high-quality-preview。开始时两端主线均为 17e7b239，基线 3ba2794c，工作区干净，无仓库 AGENTS.md。按 CONTRIBUTING.md 签署 DCO，未合并到主线。

| 里程碑 | 回退或检查点 | 负责人和交付 |
|---|---|---|
| M0 | 3ba2794c、7b8672ca | 审计与地图组完成仓库审查、六份存档、各五个镜头、浏览器采集。M0 含向导和网格，M0-clean 关闭叠加层 |
| M1 | f95e2fb4 | 主集成完成庭院镜头、日照与景深方向的雾色变化。独立研究整理公开测量和分项权重 |
| M2 | ee799b39、835095c2 | 地形组完成外露边、岸线、草皮和路缘。录制旋转近景 |
| M3 | 9ba966f8、2d74e8bc | 植被组完成实例化、坐标稳定分布和风。录制密林 |
| M4 | 1f8f3555、410b44ad | 水体组完成邻域、弧面落水和喷溅，视野外停止水面调度。录制落水口 |
| M5 | 0f990d4e、43382b4c、d7e61fe9 | 资产组完成分组材质、模型细节和可选加载器。主线整合资产、水体与植被 |
| M6 | a7848f5a | 主集成完成深度采样、气候、Ultra、调参、拖动比较和预设 |
| M7 | f0eb888f、5db41dc4、d32f9251 | 植被和水体组按独立评审恢复花树、削弱尖刺、柔化地面及瀑布。质量组和主线完成编辑回归及大图验证 |
| M8 | e9003da3、c7534638、a0611777 | 主集成及质量组调整树根、桥下、叶团、道路、夜景和深度精度，处理切换时的材质缓存。独立评审复验 A–E 和 F 录像 |

## 恢复入口

最近渲染提交 a06117777696406f4b3fbe9e327dafe601cc1a14。各开发及评审分工已交付。执行方式见[复测](visual-regression.md)。交付目录 artifacts 下的 visual-regression 按阶段和场景保留 PNG、MP4 与同名 JSON。pairs 是 A–F 对照，A、B 使用 recheck 的最后一轮 HQ，C–E 使用 M8 的连续切图，F 使用全岛俯视。各阶段 SHA 以同名 JSON 为准。源码库不包含大体积二进制结果。

静态小计从 Classic 30.1、一期 37.3 提升到 M7 54.1、M8 55.6，分母均为 97。[评审](visual-gap-analysis.md)保留局部数据与失败样例。后续优先在真机复测，检查树种差异、模型覆盖和边缘命中，见[剩余差距](remaining-gaps.md)及[性能报告](benchmarks.md)。

## 实际验收

- M8 的河谷 HQ 独立评分含动态为 57.1/100，未达 85。新增 4K/A-medium-{classic,ultra}.png 是另一对同机位截图，不代替 HQ 样本。sky 目录包含最终天气组合。30 秒视频由 150 帧组成。
- a0611777 在 Node 24.22.3 上通过 npm run build，类型检查、Vite 打包与法律页面生成均成功。通过 HTTP 启动 dist，Playwright 点击关闭更新提示、切换 3D、启用 HQ。生产包截图见 production/。解压后从 dist 的上级运行 python3 -m http.server 8080 --bind 127.0.0.1 --directory dist。
- Chromium 中完整档、轻量档各通过河谷编辑 27 项断言、画质切换、A/B 和上下文恢复。测试与软件渲染期间的帧率不能代表物理设备。

## 单测收尾

全量命令为 `npm run test:run -- --maxWorkers=2 --testTimeout=60000 --hookTimeout=90000`，在独立 qa 工作树执行，期间并行进行构建、录制及最后几项修复。首轮 819 个文件中 816 个通过，12,965 项中 12,958 项通过。道路和 MCP 各一项超过 60 秒，蓝图分享窗口五项在等待分图按钮时失败。不能把此轮标为全绿。

在 a0611777 上结束并发渲染后，沿用同一超时和并发参数追加以下三个文件名复跑，3 个文件 79 项全部通过，耗时 46.76 秒。未修改断言。单独的最终渲染与交互复测含 map3d、one-view、道路和 MCP，共 20 个文件 142 项通过，存在交集，不相加。原始日志见交付包 reports/。

- src/__tests__/tools/macros/roads/road-acceptance.test.ts
- src/__tests__/scripts/mcp-server.test.ts
- src/__tests__/spec/blueprints/share-window.test.tsx

交付包为 PetitMaker-web.zip、PetitMaker-source.zip、PetitMaker-visuals.zip 和 PetitMaker-tour.mp4。解压图集，在 index.html 所在目录启动静态 HTTP 服务即可查看。检查过 140 张 PNG 文件完整性，六组对照各自的提交、镜头、投影、地图、对象数、时间和尺寸一致。云端实际 GPU 性能和跨浏览器行为仍未验证。
