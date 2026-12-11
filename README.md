# atomic-dsh-client

Repackaged DSH Remote client: the official Android app plus our organisation CA,
built from upstream tags by CI.

上游客户端是 **Expo** 工程（`apps/android/app.json` + config plugins + `expo prebuild`），
所以这里的补丁写成 **Expo config plugin**，而不是去改生成出来的 `android/` 目录——
后者每次构建都会被覆盖，上游一升级就全废。

## 组成

| 路径 | 作用 |
| --- | --- |
| `expo/app.config.js` | 覆盖上游的 `app.json`：注册 CA 插件、可选改包名/版本号、写入默认服务器地址 |
| `expo/plugins/with-org-ca.cjs` | config plugin：生成 `network_security_config.xml`，把 CA 放进 `res/raw`，并在 manifest 里引用 |
| `expo/plugins/org-ca.cjs` | 纯函数（无依赖），单测直接覆盖 |
| `scripts/inject-signing.mjs` | 给生成的 Gradle 工程注入签名配置（幂等；没有密钥就保持未签名） |
| `.github/workflows/repack.yml` | 每天查上游 tag → 打补丁 → prebuild → 签名 → 发 Release |

## 信任模型

只对 `ORG_CA_DOMAIN` 指定的域名把组织 CA 加为**额外**信任锚，系统证书库保留：

```xml
<domain-config cleartextTrafficPermitted="true">
  <domain includeSubdomains="true">as.dev.atomreforge.net</domain>
  <trust-anchors>
    <certificates src="@raw/org_ca"/>
    <certificates src="system"/>
  </trust-anchors>
</domain-config>
```

CA 是公开文件，已随仓库提交（`certs/org-ca.pem`，`CN=Syerain Personal CA`，有效期到 2036-11），
所以 CI 不需要额外 secret。设置 `ORG_CA_DISABLE=1` 可以构建一个只信任系统证书库的对照包。

**包名**：`net.atomreforge.atomicdshgo`（与官方 `io.github.liguobao.dshremote` 不同，因此是另一个应用，
不能覆盖安装官方包）。

## 需要的仓库配置

| 类型 | 名称 | 说明 |
| --- | --- | --- |
| Secret | `ORG_KEYSTORE_BASE64` | 签名 keystore（base64）。**必须固定**，换签名无法覆盖安装 |
| Secret | `ORG_KEYSTORE_PASSWORD` | keystore 密码 |
| Secret | `ORG_KEY_ALIAS` | 密钥别名 |
| Secret | `ORG_KEY_PASSWORD` | 密钥密码（可省略，默认同 keystore 密码） |
| Variable | `ORG_CA_DOMAIN` | 证书覆盖的域名，默认 `as.dev.atomreforge.net` |
| Variable | `DSH_REMOTE_DEFAULT_SERVER` | 默认服务器地址，默认 `https://as.dev.atomreforge.net` |


## 本地验证

```bash
node test/org-ca.test.mjs      # 7 项：XML 内容、manifest 修改、资源名规范化
```

真正的 Android 构建在 CI 里跑，本地不需要 Android SDK。

## 已知前提

1. **签名不同**于官方包，手机必须先卸载官方 App 再装我们的包，官方 App 的数据不会迁移。
2. **CA 更换 = 一次完整发版**：已安装的 App 都带着旧 CA，必须重新打包分发。
3. 上游升级 Flutter/Expo/Gradle 版本时 CI 可能变红，属于正常维护；补丁本身只在
   `expo/` 下，通常不受影响。
4. 首次 CI 运行需要确认上游的安装命令（`pnpm install --frozen-lockfile`）与
   Gradle 输出路径是否如假设，跑通后即可每日自动构建。


