// i18n module for main process

type Translations = {
  [key: string]: string
}

type LocaleTranslations = {
  tray: Translations
  menu: Translations
  notification: Translations
  dialog: Translations
  error: Translations
  ui: Translations
}

const zhCN: LocaleTranslations = {
  tray: {
    userCancelled: '用户取消操作',
    userCancelledCheck: '用户已取消',
    coreStartError: '内核启动出错',
    showWindow: '显示窗口',
    hideFloatingWindow: '关闭悬浮窗',
    showFloatingWindow: '显示悬浮窗',
    enable: '连接',
    disable: '断开',
    systemProxy: '系统代理',
    virtualNetwork: 'TUN',
    outboundMode: '出站模式',
    connection: '连接方式',
    tun: 'TUN',
    proxyNeedsPort: '系统代理需要混合端口：请在设置中设置一个端口。',
    tunOffTitle: 'TUN 未能启动',
    tunOff: '内核无法启动 TUN，Noctur 已将其关闭。如果正在运行其他 VPN 应用，请先退出，然后重新连接。',
    coreMissingTitle: '找不到内核',
    coreMissing: '内核文件不见了，多半是被杀毒软件删除或拦截了。请把 Noctur 的文件夹加入杀毒软件的排除列表，然后重新安装 Noctur。',
    sysProxy: '系统代理',
    rule: '规则',
    global: '全局',
    direct: '直连',
    ruleMode: '规则模式',
    globalMode: '全局模式',
    directMode: '直连模式',
    subscriptionConfig: '订阅配置',
    openDirectory: '打开目录',
    appDirectory: '应用目录',
    workDirectory: '工作目录',
    coreDirectory: '内核目录',
    logDirectory: '日志目录',
    copyEnvVariables: '复制环境变量',
    quitKeepCore: '保留内核退出',
    restartApp: '重启应用',
    quitApp: '退出 Noctur',
    retest: '重新测试',
    directRoute: '直连',
    controllerListenError: '控制器监听错误',
    tunStartFailed: 'TUN 启动失败，前往内核设置页尝试手动授予内核权限'
  },
  menu: {
    settings: '设置…',
    showLogs: '在访达中显示日志',
    showAppData: '在访达中显示应用数据',
    about: '关于',
    aboutApp: '关于 Noctur',
    hide: '隐藏',
    hideOthers: '隐藏其他',
    showAll: '显示全部',
    quitKeepCore: '保留内核退出',
    restartApp: '重启应用',
    quitApp: '退出 Noctur',
    edit: '编辑',
    undo: '撤销',
    redo: '重做',
    cut: '剪切',
    copy: '复制',
    paste: '粘贴',
    delete: '删除',
    selectAll: '全选',
    tools: '工具',
    openDirectory: '打开目录',
    appDirectory: '应用目录',
    workDirectory: '工作目录',
    coreDirectory: '内核目录',
    logDirectory: '日志目录',
    reload: '重新加载',
    devTools: '开发者工具',
    window: '窗口',
    minimize: '最小化',
    close: '关闭',
    bringAllToFront: '前置所有窗口',
    help: '帮助',
    learnMore: '了解更多',
    reportIssue: '报告问题',
    version: '版本',
    electronProxyTool: '一个基于 Electron 的代理工具',
    ok: '确定'
  },
  notification: {
    astraMoveTitle: '尚未移动 Astra Clash 的数据',
    astraMoveBody: '本次启动使用旧文件夹中的设置和配置文件。下次启动时会再次尝试移动。',
    sysProxyEnabled: '系统代理已开启',
    sysProxyDisabled: '系统代理已关闭',
    tunEnabled: 'TUN 已开启',
    tunDisabled: 'TUN 已关闭',
    switchedToRuleMode: '已切换至规则模式',
    switchedToGlobalMode: '已切换至全局模式',
    switchedToDirectMode: '已切换至直连模式',
    profileImportSuccess: '订阅导入成功'
  },
  dialog: {
    firstRunAdmin: '首次启动请以管理员权限运行',
    appInitFailed: '应用初始化失败',
    coreStartError: '内核启动出错',
    profileImportFailed: '订阅导入失败',
    selectSubscriptionFile: '选择订阅文件'
  },
  error: {
    missingUrlParam: '缺少参数 url',
    keyCannotBeEmpty: '密钥不能为空',
    publicKeyNotInitialized: '公钥未初始化',
    privateKeyNotInitialized: '私钥未初始化',
    serviceApiNotInitialized: '服务 API 未初始化',
    keyManagerNotInitialized: '密钥管理器未初始化',
    keyManagerNotInitializedHint: '密钥管理器未初始化，请先调用 initKeyManager',
    userCancelled: '用户取消操作',
    userCancelledCheck: '用户已取消',
    serviceInitFailed: '服务初始化失败',
    serviceInstallFailed: '服务安装失败',
    serviceUninstallFailed: '服务卸载失败',
    serviceStartFailed: '服务启动失败',
    serviceStopFailed: '服务停止失败',
    serviceRestartFailed: '服务重启失败',
    serviceMayNotInstalled: '服务可能未安装',
    certFingerprintMismatch: '证书指纹不匹配',
    proxyConnectionFailed: '代理连接失败，状态码',
    networkResetOrTimeout: '网络连接被重置或超时',
    serverCertExpired: '服务器证书已过期',
    unableToVerifyCert: '无法验证服务器证书',
    certVerificationFailed: '证书验证失败',
    requestFailed: '请求失败',
    duplicateProfile: '该订阅已存在',
    subscriptionFormatError: '订阅格式错误，无法解析为有效的配置文件',
    invalidEncryptionFormat: '无效的加密格式',
    systemCorePathInvalid: '系统内核路径无效或不存在',
    systemCorePathNotSet: '系统内核路径未设置',
    corePathError: '内核路径错误',
    windowsElevationFailed: 'Windows 提权执行失败',
    linuxElevationFailed: 'Linux 提权执行失败',
    macosElevationFailed: 'macOS 提权执行失败',
    autoUpdateNotSupported: '不支持自动更新，请手动下载更新',
    sha256NotFound: '无法从 GitHub Release 中找到对应的 SHA-256 信息',
    sha256VerificationFailed: 'SHA-256 校验失败',
    localHash: '本地哈希',
    expectedHash: '与预期',
    mismatch: '不符',
    downloadCancelled: '下载已取消',
    downloadFailed: '下载失败',
    userCancelledDownload: '用户取消下载',
    scriptReturnMustBeObject: '脚本返回值必须是对象'
  },
  ui: {
    defaultTheme: '默认',
    blankSubscription: '空白订阅',
    scriptStarted: '开始执行脚本',
    scriptSuccess: '脚本执行成功',
    scriptFailed: '脚本执行失败'
  }
}

const enUS: LocaleTranslations = {
  tray: {
    userCancelled: 'User cancelled operation',
    userCancelledCheck: 'User cancelled',
    coreStartError: 'Core startup error',
    showWindow: 'Show Window',
    hideFloatingWindow: 'Hide Floating Window',
    showFloatingWindow: 'Show Floating Window',
    enable: 'Connect',
    disable: 'Disconnect',
    systemProxy: 'System Proxy',
    virtualNetwork: 'TUN',
    outboundMode: 'Outbound Mode',
    connection: 'Connection',
    tun: 'TUN',
    proxyNeedsPort: 'System Proxy needs a mixed port. Set one in Settings.',
    tunOffTitle: 'TUN Did Not Start',
    tunOff: 'The core could not start TUN, so Noctur turned it off. Quit any other VPN app, then connect again.',
    coreMissingTitle: 'Core Not Found',
    coreMissing: 'The core file is missing. Most likely your antivirus removed or blocked it: add the Noctur folder to its exclusions, then reinstall Noctur.',
    sysProxy: 'System Proxy',
    rule: 'Rule',
    global: 'Global',
    direct: 'Direct',
    ruleMode: 'Rule Mode',
    globalMode: 'Global Mode',
    directMode: 'Direct Mode',
    subscriptionConfig: 'Profiles',
    openDirectory: 'Open Directory',
    appDirectory: 'App Directory',
    workDirectory: 'Work Directory',
    coreDirectory: 'Core Directory',
    logDirectory: 'Log Directory',
    copyEnvVariables: 'Copy Environment Variables',
    quitKeepCore: 'Quit Keep Core',
    restartApp: 'Restart App',
    quitApp: 'Quit Noctur',
    retest: 'Retest',
    directRoute: 'Direct',
    controllerListenError: 'Controller listen error',
    tunStartFailed:
      'TUN failed to start, go to core settings to try to manually grant core permissions'
  },
  menu: {
    settings: 'Settings…',
    showLogs: 'Show Logs in Finder',
    showAppData: 'Show App Data in Finder',
    about: 'About',
    aboutApp: 'About Noctur',
    hide: 'Hide',
    hideOthers: 'Hide Others',
    showAll: 'Show All',
    quitKeepCore: 'Quit Keep Core',
    restartApp: 'Restart App',
    quitApp: 'Quit Noctur',
    edit: 'Edit',
    undo: 'Undo',
    redo: 'Redo',
    cut: 'Cut',
    copy: 'Copy',
    paste: 'Paste',
    delete: 'Delete',
    selectAll: 'Select All',
    tools: 'Tools',
    openDirectory: 'Open Directory',
    appDirectory: 'App Directory',
    workDirectory: 'Work Directory',
    coreDirectory: 'Core Directory',
    logDirectory: 'Log Directory',
    reload: 'Reload',
    devTools: 'Developer Tools',
    window: 'Window',
    minimize: 'Minimize',
    close: 'Close',
    bringAllToFront: 'Bring All to Front',
    help: 'Help',
    learnMore: 'Learn More',
    reportIssue: 'Report Issue',
    version: 'Version',
    electronProxyTool: 'An Electron-based proxy tool',
    ok: 'OK'
  },
  notification: {
    astraMoveTitle: 'Your Astra Clash data has not moved yet',
    astraMoveBody:
      'Noctur is using your settings and profiles from the old folder for now and will try again next time it starts.',
    sysProxyEnabled: 'System Proxy Enabled',
    sysProxyDisabled: 'System Proxy Disabled',
    tunEnabled: 'TUN Enabled',
    tunDisabled: 'TUN Disabled',
    switchedToRuleMode: 'Switched to Rule Mode',
    switchedToGlobalMode: 'Switched to Global Mode',
    switchedToDirectMode: 'Switched to Direct Mode',
    profileImportSuccess: 'Profile imported successfully'
  },
  dialog: {
    firstRunAdmin: 'Please run as administrator for the first time',
    appInitFailed: 'Application initialization failed',
    coreStartError: 'Core startup error',
    profileImportFailed: 'Profile import failed',
    selectSubscriptionFile: 'Select Subscription File'
  },
  error: {
    missingUrlParam: 'Missing parameter: url',
    keyCannotBeEmpty: 'Key cannot be empty',
    publicKeyNotInitialized: 'Public key not initialized',
    privateKeyNotInitialized: 'Private key not initialized',
    serviceApiNotInitialized: 'Service API not initialized',
    keyManagerNotInitialized: 'Key manager not initialized',
    keyManagerNotInitializedHint: 'Key manager not initialized, please call initKeyManager first',
    userCancelled: 'User cancelled operation',
    userCancelledCheck: 'User cancelled',
    serviceInitFailed: 'Service initialization failed',
    serviceInstallFailed: 'Service installation failed',
    serviceUninstallFailed: 'Service uninstallation failed',
    serviceStartFailed: 'Service start failed',
    serviceStopFailed: 'Service stop failed',
    serviceRestartFailed: 'Service restart failed',
    serviceMayNotInstalled: 'Service may not be installed',
    certFingerprintMismatch: 'Certificate fingerprint mismatch',
    proxyConnectionFailed: 'Proxy connection failed, status code',
    networkResetOrTimeout: 'Network connection reset or timed out',
    serverCertExpired: 'Server certificate has expired',
    unableToVerifyCert: 'Unable to verify server certificate',
    certVerificationFailed: 'Certificate verification failed',
    requestFailed: 'Request failed',
    duplicateProfile: 'This subscription already exists',
    subscriptionFormatError: 'Subscription format error, unable to parse as valid configuration',
    invalidEncryptionFormat: 'Invalid encryption format',
    systemCorePathInvalid: 'System core path is invalid or does not exist',
    systemCorePathNotSet: 'System core path not configured',
    corePathError: 'Core path error',
    windowsElevationFailed: 'Windows elevation failed',
    linuxElevationFailed: 'Linux elevation failed',
    macosElevationFailed: 'macOS elevation failed',
    autoUpdateNotSupported: 'Auto-update not supported, please download the update manually',
    sha256NotFound: 'Cannot find SHA-256 information for the file in GitHub Release',
    sha256VerificationFailed: 'SHA-256 verification failed',
    localHash: 'local hash',
    expectedHash: 'expected',
    mismatch: 'mismatch',
    downloadCancelled: 'Download cancelled',
    downloadFailed: 'Download failed',
    userCancelledDownload: 'User cancelled download',
    scriptReturnMustBeObject: 'Script return value must be an object'
  },
  ui: {
    defaultTheme: 'Default',
    blankSubscription: 'Blank Subscription',
    scriptStarted: 'Starting script execution',
    scriptSuccess: 'Script executed successfully',
    scriptFailed: 'Script execution failed'
  }
}

const ruRU: LocaleTranslations = {
  tray: {
    userCancelled: 'Операция отменена пользователем',
    userCancelledCheck: 'Отменено пользователем',
    coreStartError: 'Ошибка запуска ядра',
    showWindow: 'Показать окно',
    hideFloatingWindow: 'Скрыть плавающее окно',
    showFloatingWindow: 'Показать плавающее окно',
    enable: 'Подключить',
    disable: 'Отключить',
    systemProxy: 'Системный прокси',
    virtualNetwork: 'TUN',
    outboundMode: 'Режим маршрутизации',
    connection: 'Подключение',
    tun: 'TUN',
    proxyNeedsPort: 'Системному прокси нужен смешанный порт. Укажите его в настройках.',
    tunOffTitle: 'TUN не запустился',
    tunOff: 'Ядро не смогло запустить TUN, поэтому Noctur его выключил. Закройте другие VPN-приложения и подключитесь снова.',
    coreMissingTitle: 'Ядро не найдено',
    coreMissing: 'Файл ядра пропал. Скорее всего, его удалил или заблокировал антивирус: добавьте папку Noctur в исключения антивируса и переустановите Noctur.',
    sysProxy: 'Системный прокси',
    rule: 'Правило',
    global: 'Глобальный',
    direct: 'Прямой',
    ruleMode: 'Режим правил',
    globalMode: 'Глобальный режим',
    directMode: 'Прямой режим',
    subscriptionConfig: 'Профили',
    openDirectory: 'Открыть папку',
    appDirectory: 'Папка приложения',
    workDirectory: 'Рабочая папка',
    coreDirectory: 'Папка ядра',
    logDirectory: 'Папка логов',
    copyEnvVariables: 'Копировать переменные окружения',
    quitKeepCore: 'Выйти, сохранив ядро',
    restartApp: 'Перезапустить приложение',
    quitApp: 'Выйти из Noctur',
    retest: 'Повторить тест',
    directRoute: 'Напрямую',
    controllerListenError: 'Ошибка прослушивания контроллера',
    tunStartFailed:
      'Не удалось запустить TUN. Перейдите в настройки ядра и попробуйте предоставить права вручную'
  },
  menu: {
    settings: 'Настройки…',
    showLogs: 'Показать журналы в Finder',
    showAppData: 'Показать данные приложения в Finder',
    about: 'О программе',
    aboutApp: 'О Noctur',
    hide: 'Скрыть',
    hideOthers: 'Скрыть остальные',
    showAll: 'Показать все',
    quitKeepCore: 'Выйти, сохранив ядро',
    restartApp: 'Перезапустить приложение',
    quitApp: 'Выйти из Noctur',
    edit: 'Правка',
    undo: 'Отменить',
    redo: 'Повторить',
    cut: 'Вырезать',
    copy: 'Копировать',
    paste: 'Вставить',
    delete: 'Удалить',
    selectAll: 'Выбрать все',
    tools: 'Инструменты',
    openDirectory: 'Открыть папку',
    appDirectory: 'Папка приложения',
    workDirectory: 'Рабочая папка',
    coreDirectory: 'Папка ядра',
    logDirectory: 'Папка логов',
    reload: 'Перезагрузить',
    devTools: 'Инструменты разработчика',
    window: 'Окно',
    minimize: 'Свернуть',
    close: 'Закрыть',
    bringAllToFront: 'Вывести все окна на передний план',
    help: 'Помощь',
    learnMore: 'Узнать больше',
    reportIssue: 'Сообщить о проблеме',
    version: 'Версия',
    electronProxyTool: 'Прокси-инструмент на базе Electron',
    ok: 'ОК'
  },
  notification: {
    astraMoveTitle: 'Данные Astra Clash ещё не перенесены',
    astraMoveBody:
      'Сейчас Noctur использует настройки и профили из старой папки и попробует перенести их при следующем запуске.',
    sysProxyEnabled: 'Системный прокси включён',
    sysProxyDisabled: 'Системный прокси отключён',
    tunEnabled: 'TUN включён',
    tunDisabled: 'TUN отключён',
    switchedToRuleMode: 'Включён режим правил',
    switchedToGlobalMode: 'Включён глобальный режим',
    switchedToDirectMode: 'Включён прямой режим',
    profileImportSuccess: 'Подписка успешно импортирована'
  },
  dialog: {
    firstRunAdmin: 'При первом запуске откройте приложение от имени администратора',
    appInitFailed: 'Ошибка инициализации приложения',
    coreStartError: 'Ошибка запуска ядра',
    profileImportFailed: 'Ошибка импорта подписки',
    selectSubscriptionFile: 'Выберите файл подписки'
  },
  error: {
    missingUrlParam: 'Отсутствует параметр: url',
    keyCannotBeEmpty: 'Ключ не может быть пустым',
    publicKeyNotInitialized: 'Открытый ключ не инициализирован',
    privateKeyNotInitialized: 'Закрытый ключ не инициализирован',
    serviceApiNotInitialized: 'API службы не инициализирован',
    keyManagerNotInitialized: 'Менеджер ключей не инициализирован',
    keyManagerNotInitializedHint:
      'Менеджер ключей не инициализирован, сначала вызовите initKeyManager',
    userCancelled: 'Операция отменена пользователем',
    userCancelledCheck: 'Отменено пользователем',
    serviceInitFailed: 'Ошибка инициализации службы',
    serviceInstallFailed: 'Ошибка установки службы',
    serviceUninstallFailed: 'Ошибка удаления службы',
    serviceStartFailed: 'Ошибка запуска службы',
    serviceStopFailed: 'Ошибка остановки службы',
    serviceRestartFailed: 'Ошибка перезапуска службы',
    serviceMayNotInstalled: 'Служба, возможно, не установлена',
    certFingerprintMismatch: 'Несоответствие отпечатка сертификата',
    proxyConnectionFailed: 'Ошибка подключения через прокси, код состояния',
    networkResetOrTimeout: 'Сетевое соединение сброшено или превышено время ожидания',
    serverCertExpired: 'Сертификат сервера истёк',
    unableToVerifyCert: 'Не удалось проверить сертификат сервера',
    certVerificationFailed: 'Ошибка проверки сертификата',
    requestFailed: 'Ошибка запроса',
    duplicateProfile: 'Эта подписка уже существует',
    subscriptionFormatError: 'Неверный формат подписки: не удалось разобрать конфигурационный файл',
    invalidEncryptionFormat: 'Недопустимый формат шифрования',
    systemCorePathInvalid: 'Путь к системному ядру некорректен или не существует',
    systemCorePathNotSet: 'Путь к системному ядру не задан',
    corePathError: 'Ошибка пути к ядру',
    windowsElevationFailed: 'Ошибка повышения привилегий Windows',
    linuxElevationFailed: 'Ошибка повышения привилегий Linux',
    macosElevationFailed: 'Ошибка повышения привилегий macOS',
    autoUpdateNotSupported: 'Автообновление не поддерживается, скачайте обновление вручную',
    sha256NotFound: 'Не удалось найти SHA-256 для файла в GitHub Release',
    sha256VerificationFailed: 'Ошибка проверки SHA-256',
    localHash: 'локальный хэш',
    expectedHash: 'ожидаемый',
    mismatch: 'не совпадает',
    downloadCancelled: 'Загрузка отменена',
    downloadFailed: 'Ошибка загрузки',
    userCancelledDownload: 'Пользователь отменил загрузку',
    scriptReturnMustBeObject: 'Возвращаемое значение скрипта должно быть объектом'
  },
  ui: {
    defaultTheme: 'По умолчанию',
    blankSubscription: 'Пустой профиль',
    scriptStarted: 'Запуск скрипта',
    scriptSuccess: 'Скрипт выполнен успешно',
    scriptFailed: 'Ошибка выполнения скрипта'
  }
}

const locales: { [key: string]: LocaleTranslations } = {
  'zh-CN': zhCN,
  'en-US': enUS,
  'ru-RU': ruRU
}

let currentLanguage = 'en-US'

/**
 * Noctur: the language at startup, before the window loads, so the menu bar menu, notifications and
 * dialogs use it from launch. The one saved from the window, else the system's first preferred
 * language when the app has it, else English (the window's rules, i18n.ts in the renderer).
 */
export function pickLanguage(saved: string | undefined, system: string[]): string {
  if (saved && locales[saved]) return saved
  const lang = system[0] ?? ''
  if (lang.startsWith('zh')) return 'zh-CN'
  if (lang.startsWith('ru')) return 'ru-RU'
  return 'en-US'
}

export function setLanguage(lang: string): void {
  if (locales[lang]) {
    currentLanguage = lang
  }
}

export function t(key: string): string {
  const [namespace, translationKey] = key.split('.')
  const locale = locales[currentLanguage] || locales['en-US']
  const ns = namespace as keyof LocaleTranslations

  if (locale[ns] && locale[ns][translationKey]) {
    return locale[ns][translationKey]
  }

  // Fallback to English if translation not found
  const fallback = locales['en-US']
  if (fallback[ns] && fallback[ns][translationKey]) {
    return fallback[ns][translationKey]
  }

  return key
}
