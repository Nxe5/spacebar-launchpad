export interface DeviceManifest {
  $schema?: string;
  manifestVersion: string;
  
  device: {
    id: string;
    name: string;
    manufacturer: string;
    productId?: string;
    vendorId?: string;
    serialPattern?: string;
    type: string;
    category?: string;
    image?: string;
    description?: string;
  };

  module: {
    version: string;
    author: string;
    license?: string;
    repository?: string;
    entryPoint: string;
    style?: string;
  };

  signature?: {
    type: string;
    publicKey: string;
    hash: string;
    timestamp: string;
    signer: string;
  } | null;

  connection: {
    types: string[];
    serial?: {
      baudRate: number;
      dataBits: number;
      stopBits: number;
      parity: string;
      handshake: string;
      autoDetect: boolean;
    };
    usbHid?: {
      usagePage: number;
      usage: number;
      reportSize: number;
    };
    protocol?: {
      version: string;
      encoding: string;
      endianness: string;
      checksumType: string;
    };
  };

  capabilities?: {
    lighting?: {
      enabled: boolean;
      type?: string;
      colors?: number;
      effects?: string[];
      zones?: number;
      customizable?: boolean;
    };
    keyBinding?: {
      enabled: boolean;
      keys?: number;
      layers?: number;
      macroSupport?: boolean;
      remappable?: boolean;
      profiles?: boolean;
    };
    macros?: {
      enabled: boolean;
      maxLength?: number;
      storage?: string;
      types?: string[];
      scripting?: boolean;
    };
    firmware?: {
      updatable: boolean;
      method?: string;
      currentVersion?: string;
      minVersion?: string;
      maxSize?: number;
    };
    storage?: {
      type: string;
      size: number;
      userAccessible: boolean;
    };
    display?: {
      enabled: boolean;
    };
    audio?: {
      enabled: boolean;
    };
  };

  requirements?: {
    app?: {
      minVersion?: string;
      maxVersion?: string | null;
    };
    os?: {
      windows?: string;
      macos?: string;
      linux?: string;
    };
    runtime?: {
      node?: string;
      electron?: string;
    };
    permissions?: string[];
  };

  ui?: {
    navigation?: Array<{
      id: string;
      label: string;
      icon?: string;
      component: string;
      order?: number;
      enabled?: boolean;
    }>;
    theme?: {
      primaryColor?: string;
      accentColor?: string;
      customCSS?: boolean;
    };
    layout?: {
      type: string;
      customizable: boolean;
    };
  };

  api?: {
    version: string;
    endpoints?: {
      firmware?: string;
      profiles?: string;
      updates?: string;
    };
    authentication?: {
      required: boolean;
      type?: string;
    };
  };

  dependencies?: Record<string, string>;
  hooks?: Record<string, string>;
  localization?: {
    defaultLanguage: string;
    supportedLanguages: string[];
    translationPath: string;
  };
  metadata?: {
    website?: string;
    documentation?: string;
    support?: string;
    changelog?: string;
    eula?: string;
  };

  warning?: {
    unsigned: boolean;
    message?: string;
    risks?: string[];
  };
}

