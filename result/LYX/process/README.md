# DeepSeek 成就分类

[DataAgent.py](DataAgent.py) 按游戏读取已有的 [LYX 数据库](../docs/DATA_SOURCES.md#lyx-个人数据库)。[game_intro.py](game_intro.py) 提供简介，[deepseek_transport.py](deepseek_transport.py) 处理请求和超时。通过结构、身份、标签及证据检查后，[local_database.py](local_database.py) 逐款提交达到置信度门槛的标签。

`plan` 离线预检，不调用 API。`check-connection` 和 `classify` 可能产生付费请求，后者会写库。[datacache.py](datacache.py) 维护累计候选和低分记录。两张 CSV 不能替代原始响应缓存。命令、预算和写入保护见[分类说明](../docs/DEEPSEEK_CLASSIFICATION.md)。

[正式分析](../analysis/README.md)采用 WWH 的分类和主线节点，复算时无需执行本目录程序。
