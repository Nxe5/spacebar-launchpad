import Store from 'electron-store';

export interface AppConfig {
  app: {
    version: string;
    theme: 'dark' | 'light';
    language: string;
    updateChannel: 'stable' | 'beta' | 'alpha';
    telemetry: boolean;
  };
  devices: {
    autoConnect: boolean;
    connectionTimeout: number;
    retryAttempts: number;
  };
  modules: {
    official: string[];
    community: string[];
    allowUnsigned: boolean;
  };
}

const defaultConfig: AppConfig = {
  app: {
    version: '1.0.0',
    theme: 'dark',
    language: 'en',
    updateChannel: 'stable',
    telemetry: false,
  },
  devices: {
    autoConnect: true,
    connectionTimeout: 5000,
    retryAttempts: 3,
  },
  modules: {
    official: ['mp-01', 'nano-01'],
    community: [],
    allowUnsigned: false,
  },
};

export class ConfigManager {
  private store: Store<AppConfig>;

  constructor() {
    this.store = new Store<AppConfig>({
      defaults: defaultConfig,
      name: 'config',
    });
  }

  get<K extends keyof AppConfig>(key: K): AppConfig[K] | undefined {
    return this.store.get(key);
  }

  set<K extends keyof AppConfig>(key: K, value: AppConfig[K]): void {
    this.store.set(key, value);
  }

  getNested<K extends keyof AppConfig, T extends keyof AppConfig[K]>(
    key: K,
    nestedKey: T
  ): AppConfig[K][T] {
    const section = this.store.get(key);
    return section[nestedKey];
  }

  setNested<K extends keyof AppConfig, T extends keyof AppConfig[K]>(
    key: K,
    nestedKey: T,
    value: AppConfig[K][T]
  ): void {
    const section = this.store.get(key);
    this.store.set(key, {
      ...section,
      [nestedKey]: value,
    });
  }

  getAll(): AppConfig {
    return this.store.store;
  }
}
