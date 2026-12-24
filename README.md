# 海岸环道

在 iPad 浏览器里直接打开的 3D 赛车游戏。画面按屏幕原生像素渲染，在支持的设备上输出 HDR。

![比赛画面](docs/preview.jpg)

## 玩法

- 4.33 公里赛道，含隧道、高架桥和发夹弯
- 黄昏、晴日、夜雨初歇三种时段，八车比赛或单人计时
- 氮气加速，尾焰颜色随车速变化：橙红、金黄、蓝、紫
- 撞击对抗：撞空对手的车身耐久即可“击退”，对手也会反击

| 操作 | 触屏 | 键盘 | 手柄 |
|---|---|---|---|
| 转向 | 左侧滑动 | 方向键或 A / D | 左摇杆 |
| 油门 / 刹车 | 右侧按键 | W / S | RT / LT |
| 氮气 | 氮气键 | Shift | B 或 RB |
| 手刹 | 手刹键 | 空格 | A |
| 切换镜头 | 右上角相机 | C | Y |
| 暂停 | 右上角暂停 | P | 菜单键 |

## 运行

纯静态网页，不需要构建。用 GitHub Pages 发布，或在本地启动一个静态服务器：

```bash
python3 -m http.server 8000
```

然后打开 `http://localhost:8000`。直接双击 `index.html` 不能运行，因为浏览器不允许从本地文件加载模块。

## 设备要求

- 推荐 iPadOS / iOS 26 及以上，使用 WebGPU；其他浏览器会自动改用 WebGL 2
- HDR 需要带 XDR 或 OLED 屏的设备，其他屏幕显示标准动态范围
- 首次载入约 19 MB
- 手机或较旧的设备如果卡顿，请在设置里把画质改为“流畅”

## 目录

- `js/`：游戏代码
- `assets/`：模型、贴图和赛道数据
- `vendor/`：three.js r187
- `tools/`：素材生成脚本和测试工具，游戏运行时不需要

## 版权

© 2026 落鸿。作者自己创作的部分**保留所有权利**，完整说明见 [LICENSE](LICENSE)。

- 欢迎免费游玩、分享网址，也欢迎浏览代码。
- 未经作者书面同意，不得复制、修改、重新发布或用于任何商业用途。想改编或使用，请先在本仓库提 Issue 联系作者。
- 本游戏完全免费。如果有人向你收费，那与作者无关。
- 下面列出的第三方素材不受上述限制，仍按各自的许可证使用。

The author's own work is all rights reserved. Third-party assets remain under their original licences.

## 素材与许可

- 车模 “Car Concept”：Khronos glTF Sample Assets，作者 Eric Chadwick / DGG，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，基于 Unity Fan 的 CC0 模型。已去除标志、减面并增加排气管
- 地面与岩石贴图：ambientCG，CC0
- 沥青贴图：Poly Haven，作者 Rob Tuytel，CC0
- 树叶与树皮贴图：EZ-Tree，作者 Daniel Greenheck，MIT
- 渲染引擎：three.js，MIT，见 `vendor/THREE_LICENSE.txt`

赛道边的赞助商均为虚构。
