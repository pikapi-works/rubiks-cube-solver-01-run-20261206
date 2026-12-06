# Rubik's Cube Solver — make.fun rubiks-cube-solver-01-run-20261206

参赛作品：为 10 个 16–18 步随机打乱的 3x3x3 魔方求解的程序（Node 22，`node /bot/main.ts`）。
只做作品，不提交；提交须由用户在主聊天确认后执行。

## 运行方式

```sh
MAKEFUN_INPUT_DIR=<input> MAKEFUN_OUTPUT_DIR=<output> node main.ts
```

输入 `<input>/<id>/cube.txt`（54 字母 facelet 串，Kociemba 顺序），输出
`<output>/<id>/solution.txt`（空格分隔的走法串，half-turn metric）。
本地练习集复现：

```sh
MAKEFUN_INPUT_DIR=<kit>/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

## 算法

Herbert Kociemba 的 two-phase 算法（kit 自带的 cubejs 1.3.2 移植，MIT，见 NOTICE），
相对主办方基线 two-phase 1.0.0（首次 ≤22 步解即停）有两处改进：

1. **第三张 phase-1 剪枝表 twistFlip**：twist（2187）× flip（2048）联合 BFS 表，
   phase-1 下界取三张成对表（sliceFlip、sliceTwist、twistFlip）的最大值。
   建表约 +0.7 秒，但 phase-1 枚举效率提高数倍——同等节点预算下解更短。
2. **三轴向搜索**：整 cube 旋转，分别以 UD、FB、RL 为特殊轴各搜一次，取最短解
   （`orient.mjs`：3D 坐标推导的 facelet 置换 + 字母重标记，已用 kit 的
   `Cube.fromFacelets` 与解法回放验证）。单轴首解平均 21.7 步，三轴取最短 21.4 步；
   配合节点预算改进后平均 19.1 步。

搜索预算按**节点数**（每 cube 每轴向 10,000,000 节点）而非时钟：
两次运行输出字节完全相同，且无网络、无时钟依赖。若三轴向均未找到解，
回退到一次无预算的首解搜索（22 步内必有解），保证每个实例都有答案。

## 本地测试结果

### 官方练习集（kit 内 practice set，10 个实例）

| | 基线 two-phase 1.0.0 | 本作品 |
|---|---|---|
| 平均步数 | 21.70（20–22） | **19.10（18–20）** |
| 得分（checker 公式） | 585,405 / 1,000,000 | **697,332 / 1,000,000** |
| 总耗时（含建表） | 2.5 秒 | 约 22 秒（60 秒上限内，约 3 倍余量） |

各实例：i001 19 步 / i002 20 / i003 19 / i004 20 / i005 19 / i006 19 / i007 20 / i008 18 / i009 19 / i010 18。

### 随机打乱测试（`node test.mjs 50 12345`）

自写打乱器按 kit 生成器规则（16–18 步、无抵消相邻步），解法用 kit 的 cubie 模型回放验证：

- **50/50 全部解出（100%）**，平均 **18.60 步**，最短 13 步，最长 20 步
- 2.00 秒/个（10 个实例约 20 秒 + 建表约 2.5 秒）
- 按 checker 公式对 par 计分：平均 723.3 / 1000
- 确定性：同一打乱求解两次，输出完全相同

### 方案比较（练习集，决定最终参数的实验记录）

- 单轴 + 10M 节点：平均 20.10 步；单轴 + 100M 节点：19.60 步、46 秒（太慢）
- 三轴 × 10M 节点：**19.10 步、约 20 秒**（采用）
- 三轴 × 30M 节点：19.00 步、55 秒（收益微小且逼近 60 秒墙，放弃）
- 12 朝向 × 2.5M 节点：19.50 步（每向太浅，放弃）

## 文件清单

| 文件 | 说明 |
|---|---|
| `main.ts` | 入口：读 cube.txt，三轴向搜索，写 solution.txt（纯 JS 语法，Node 22 可直接运行） |
| `twophase.mjs` | two-phase 搜索 + 剪枝表（含新增 twistFlip 表；源自 kit 的 cubejs 移植） |
| `cube.mjs` | kit 的 cubie 模型（facelet 串、18 种走法） |
| `orient.mjs` | 整 cube 旋转（UD/FB/RL 三轴向）与解法映射回原朝向 |
| `test.mjs` | 本地测试：随机打乱生成、求解、回放验证、确定性检查 |
| `LICENSE`、`NOTICE` | cubejs / two-phase 上游 MIT 许可与版权说明 |

仓库总大小：约 33 KB（上限 1 MiB）。

## Update 2026-12-06: inverse-cube search family

A third improvement: the inverse cube is searched under the same three
orientations (5M nodes each). A solution of the inverse, read backwards with
each move inverted, solves the original cube with a different phase-1/phase-2
split, and the best of both families is kept. On 30 seeded scrambles this
moved the mean from 18.53 to 17.80 moves (checker points 728 -> 773 of
1000 per cube), at ~31 s per 10-cube set including table init.
