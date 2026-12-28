# 预览升级记录

- M0 基线 3ba2794c，工具 7b8672ca，分支 feat/high-quality-preview，[PR 1](https://github.com/PengZirong/PetitMaker/pull/1)。Fork 和上游主分支均为 17e7b239。初始目录干净，无仓库 AGENTS.md。提交遵循 CONTRIBUTING.md 的 DCO 要求。
- A–F 存档往返及规则检查通过。Chromium 实际启动了完整编辑器，A 中景与近景各两张图，画布与编辑器全屏分开保留。第一组 editor.png 中欢迎向导仍覆盖 UI，画布不含向导。后续使用可访问按钮关闭向导，关闭分块线，另存 M0-clean。产物在 artifacts/visual-regression/，不进入 Git。
- 第一阶段 preview 与 one-view 两套测试 19 项通过。完整构建、全套单测、动态采样、兼容性和资源释放验证待完成。
- 视觉研究与独立评审负责公开画面测量和阶段复核。架构审计与地图任务已交付，分别转入独立工作树 terrain（M2）及 plants（M3）。主线负责 M1 镜头、日光、调色和实机集成。后续依次整合水体、建筑、环境，再进行两轮独立评审和性能回归。
