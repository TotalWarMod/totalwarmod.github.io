# TotalWarMod 协作设计中心 (`totalwarmod.github.io`)

面向 **`TotalWarMod`** 组织的零服务器多人协作网站（托管于 GitHub Pages），用于统筹管理 **甲申 1644 / 绍宋 1127 / 元末 1360** 三大 Mod 的重做设计：

- **总设计文档**：在线 Markdown 阅读、分屏实时编辑并提交到仓库。
- **大地图 300 城工作台**：511 → 302 区域（299 陆地城 + 31 战略关隘）交互式审阅、保留/删减切换、TSV 导出、地图截图上传。
- **甲胄图库 & 规范**：甲申 35 套 + 绍宋/元末 82 套独立甲胄，支持批量拖拽 / `Ctrl+V` 上传实拍图与参考图、通道染色区说明、禁宋环臂铠 & 禁蒙古汉风筛选。
- **三大 Mod 兵种树（T1–T5）+ 外藩（T1–T3）**：按阵营线与 Tier 展示、实时红线违规校验、关联甲胄卡片、上传兵牌图、导出 TSV。
- **团队共享图库**：自动压缩为轻量化 WebP 上传至 `public/uploads/`，一键复制 Markdown 链接。
- **权限与修改日志**：结合 GitHub 组织仓库权限 + `public/data/permissions.json` 分模块授权，支持直推 `main` 或自动发起 PR 审核，并实时展示 Git Commit 操作记录。

## 本地运行

```bash
npm install
npm run dev
```

重新从上游三个 Mod 仓库同步初始数据：

```bash
python3 scripts/seed_data.py
```

## 上线到 `https://totalwarmod.github.io`

1. 在 GitHub 组织 `TotalWarMod` 下创建公开仓库 **`totalwarmod.github.io`**（或直接用 `gh repo create TotalWarMod/totalwarmod.github.io --public`）。
2. 推送本目录代码到 `main` 分支：
   ```bash
   git init -b main
   git add .
   git commit -m "Initial TotalWarMod collaborative hub"
   git remote add origin git@github.com:TotalWarMod/totalwarmod.github.io.git
   git push -u origin main
   ```
3. 打开仓库 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**，等待约 1 分钟即可访问 `https://totalwarmod.github.io`。
4. 在 **Settings → Collaborators and teams** 中把协作者加为 `Write` / `Admin`，再在网站「权限与修改日志」页分配各自负责的编辑模块即可。
